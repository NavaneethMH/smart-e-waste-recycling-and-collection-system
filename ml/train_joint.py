"""
Stage 3: Reproducible Joint Multi-Task Training Pipeline for Smart E-Waste Classifier.

Trains:
1. Semantic Validation Head (binary: 0=non_electronic, 1=electronic)
2. Category Classification Head (5 classes: phones, computers, tvs, cables, appliances)

CRITICAL SAFEGUARDS:
- Condition head (good, mild, damaged) is retained architecturally for compatibility,
  but its loss is strictly excluded (weight=0.0) because condition labels in
  dataset_manifest_v2_1.csv are marked UNVERIFIED_SYNTHETIC.
- Test split is strictly locked and rejected if passed to JointEWasteDataset.
- Never overwrites production weights (ml/weights/ewaste_resnet18.pth).
"""

import argparse
import json
import random
import time
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
import torch
import torch.nn as nn
import torch.optim as optim
import yaml
from PIL import Image
from torch.utils.data import DataLoader, Dataset
from torchvision import transforms

from ml.models.model import EWasteClassifier

CATEGORY_MAP: Dict[str, int] = {
    "phones": 0,
    "computers": 1,
    "tvs": 2,
    "cables": 3,
    "appliances": 4,
}
SEMANTIC_MAP: Dict[str, int] = {
    "non_electronic": 0,
    "electronic": 1,
}


def set_seed(seed: int = 42) -> None:
    """Set random seeds for reproducibility across Python, NumPy, and PyTorch."""
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)
        torch.backends.cudnn.deterministic = True
        torch.backends.cudnn.benchmark = False


def get_transforms(split: str, image_size: int = 224) -> transforms.Compose:
    """Return train (augmented) or val (deterministic) image transforms."""
    normalize = transforms.Normalize(
        mean=[0.485, 0.456, 0.406],
        std=[0.229, 0.224, 0.225],
    )
    if split == "train":
        return transforms.Compose([
            transforms.RandomResizedCrop(image_size, scale=(0.8, 1.0)),
            transforms.RandomHorizontalFlip(p=0.5),
            transforms.RandomRotation(degrees=15),
            transforms.ColorJitter(brightness=0.2, contrast=0.2, saturation=0.2),
            transforms.ToTensor(),
            normalize,
        ])
    return transforms.Compose([
        transforms.Resize((image_size, image_size)),
        transforms.ToTensor(),
        normalize,
    ])


class JointEWasteDataset(Dataset):
    """
    Joint dataset combining:
    - Electronic e-waste images from dataset_manifest_v2_1.csv (semantic=1, category=0..4)
    - Non-electronic distractor images from distractor_manifest.csv (semantic=0, category=-1)
    """

    def __init__(
        self,
        split: str,
        manifest_path: Path,
        electronic_base_dir: Path,
        distractor_manifest_path: Optional[Path] = None,
        distractor_base_dir: Optional[Path] = None,
        transform: Optional[transforms.Compose] = None,
    ):
        if split not in ("train", "val"):
            raise ValueError(
                f"Invalid split '{split}' for training/validation. "
                "The 'test' split is strictly locked until Stage 5."
            )

        self.split = split
        self.transform = transform
        self.records: List[Dict] = []

        # Load electronic e-waste manifest (v2.1)
        df_elec = pd.read_csv(manifest_path)
        df_elec = df_elec[df_elec["split"] == split].reset_index(drop=True)
        for _, row in df_elec.iterrows():
            img_path = electronic_base_dir / split / row["category"] / row["image_id"]
            self.records.append({
                "path": img_path,
                "semantic_label": SEMANTIC_MAP["electronic"],
                "category_label": CATEGORY_MAP[row["category"]],
                "source": row.get("source", "unknown"),
            })

        # Load non-electronic distractor manifest if provided
        if distractor_manifest_path is not None and distractor_manifest_path.exists():
            df_dist = pd.read_csv(distractor_manifest_path)
            df_dist = df_dist[df_dist["split"] == split].reset_index(drop=True)
            base_dist = distractor_base_dir or Path("ml/data")
            for _, row in df_dist.iterrows():
                img_path = base_dist / split / row["class_name"] / row["image_id"]
                self.records.append({
                    "path": img_path,
                    "semantic_label": SEMANTIC_MAP["non_electronic"],
                    "category_label": -1,  # Ignored by CrossEntropyLoss(ignore_index=-1)
                    "source": row.get("source", "distractor"),
                })

    def __len__(self) -> int:
        return len(self.records)

    def __getitem__(self, idx: int) -> Tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
        rec = self.records[idx]
        image = Image.open(rec["path"]).convert("RGB")
        if self.transform:
            image = self.transform(image)
        return (
            image,
            torch.tensor(rec["semantic_label"], dtype=torch.long),
            torch.tensor(rec["category_label"], dtype=torch.long),
        )


def compute_class_weights(labels: List[int], num_classes: int) -> torch.Tensor:
    """Compute inverse-frequency class weights normalized to mean 1.0."""
    counts = np.bincount([l for l in labels if 0 <= l < num_classes], minlength=num_classes)
    counts = np.maximum(counts, 1)
    weights = 1.0 / counts.astype(np.float32)
    weights = weights / weights.mean()
    return torch.tensor(weights, dtype=torch.float32)


def compute_joint_loss(
    cat_logits: torch.Tensor,
    semantic_logits: torch.Tensor,
    cat_targets: torch.Tensor,
    semantic_targets: torch.Tensor,
    cat_criterion: nn.Module,
    sem_criterion: nn.Module,
    sem_weight: float = 1.0,
    cat_weight: float = 1.0,
) -> Tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
    """
    Compute weighted joint semantic + category loss.
    Condition head is intentionally excluded (weight=0.0).
    """
    sem_loss = sem_criterion(semantic_logits, semantic_targets)

    valid_cat_mask = cat_targets != -1
    if valid_cat_mask.any():
        cat_loss = cat_criterion(cat_logits, cat_targets)
    else:
        cat_loss = torch.tensor(0.0, device=cat_logits.device, dtype=cat_logits.dtype)

    total_loss = (sem_weight * sem_loss) + (cat_weight * cat_loss)
    return total_loss, sem_loss, cat_loss


def set_backbone_trainable(model: EWasteClassifier, trainable: bool) -> None:
    """Freeze or unfreeze the ResNet18 backbone parameters."""
    for param in model.backbone.parameters():
        param.requires_grad = trainable


def save_checkpoint(
    path: Path,
    model: EWasteClassifier,
    optimizer: optim.Optimizer,
    scheduler: optim.lr_scheduler._LRScheduler,
    epoch: int,
    best_val_loss: float,
    patience_counter: int,
    config: Dict,
    history: List[Dict],
) -> None:
    """Save resumable training checkpoint."""
    path.parent.mkdir(parents=True, exist_ok=True)
    torch.save(
        {
            "epoch": epoch,
            "model_state_dict": model.state_dict(),
            "optimizer_state_dict": optimizer.state_dict(),
            "scheduler_state_dict": scheduler.state_dict(),
            "best_val_loss": best_val_loss,
            "patience_counter": patience_counter,
            "config": config,
            "history": history,
        },
        str(path),
    )


def load_checkpoint(
    path: Path,
    model: EWasteClassifier,
    optimizer: Optional[optim.Optimizer] = None,
    scheduler: Optional[optim.lr_scheduler._LRScheduler] = None,
    device: torch.device = torch.device("cpu"),
) -> Dict:
    """Load resumable training checkpoint."""
    ckpt = torch.load(str(path), map_location=device, weights_only=False)
    model.load_state_dict(ckpt["model_state_dict"])
    if optimizer is not None and "optimizer_state_dict" in ckpt:
        optimizer.load_state_dict(ckpt["optimizer_state_dict"])
    if scheduler is not None and "scheduler_state_dict" in ckpt:
        scheduler.load_state_dict(ckpt["scheduler_state_dict"])
    return ckpt


def run_epoch(
    model: EWasteClassifier,
    loader: DataLoader,
    cat_criterion: nn.Module,
    sem_criterion: nn.Module,
    device: torch.device,
    sem_weight: float,
    cat_weight: float,
    optimizer: Optional[optim.Optimizer] = None,
) -> Dict[str, float]:
    """Run one training or validation epoch (no condition metrics reported)."""
    is_train = optimizer is not None
    model.train() if is_train else model.eval()

    total_loss_sum = 0.0
    sem_loss_sum = 0.0
    cat_loss_sum = 0.0
    sem_correct = 0
    sem_total = 0
    cat_correct = 0
    cat_total = 0

    ctx = torch.enable_grad() if is_train else torch.no_grad()
    with ctx:
        for images, sem_targets, cat_targets in loader:
            images = images.to(device)
            sem_targets = sem_targets.to(device)
            cat_targets = cat_targets.to(device)

            if is_train:
                optimizer.zero_grad()

            cat_logits, _cond_logits, sem_logits = model(images)
            loss, sem_loss, cat_loss = compute_joint_loss(
                cat_logits,
                sem_logits,
                cat_targets,
                sem_targets,
                cat_criterion,
                sem_criterion,
                sem_weight=sem_weight,
                cat_weight=cat_weight,
            )

            if is_train:
                loss.backward()
                optimizer.step()

            bs = images.size(0)
            total_loss_sum += loss.item() * bs
            sem_loss_sum += sem_loss.item() * bs
            cat_loss_sum += cat_loss.item() * bs

            sem_correct += (sem_logits.argmax(dim=1) == sem_targets).sum().item()
            sem_total += bs

            valid_mask = cat_targets != -1
            if valid_mask.any():
                cat_correct += (
                    cat_logits[valid_mask].argmax(dim=1) == cat_targets[valid_mask]
                ).sum().item()
                cat_total += int(valid_mask.sum().item())

    return {
        "loss": total_loss_sum / max(sem_total, 1),
        "sem_loss": sem_loss_sum / max(sem_total, 1),
        "cat_loss": cat_loss_sum / max(sem_total, 1),
        "sem_acc": sem_correct / max(sem_total, 1),
        "cat_acc": cat_correct / max(cat_total, 1),
    }


def train_from_config(config_path: Path, resume_path: Optional[Path] = None, dry_run: bool = False) -> None:
    """Execute the configured Stage 3/4 training pipeline."""
    with open(config_path, "r", encoding="utf-8") as f:
        cfg = yaml.safe_load(f)

    set_seed(cfg.get("seed", 42))
    requested_device = cfg.get("device", "cuda")
    device = torch.device(
        "cuda" if requested_device == "cuda" and torch.cuda.is_available() else "cpu"
    )

    data_cfg = cfg["data"]
    train_ds = JointEWasteDataset(
        split="train",
        manifest_path=Path(data_cfg["manifest_path"]),
        electronic_base_dir=Path(data_cfg["electronic_base_dir"]),
        distractor_manifest_path=Path(data_cfg["distractor_manifest_path"]),
        distractor_base_dir=Path(data_cfg["distractor_base_dir"]),
        transform=get_transforms("train", data_cfg["image_size"]),
    )
    val_ds = JointEWasteDataset(
        split="val",
        manifest_path=Path(data_cfg["manifest_path"]),
        electronic_base_dir=Path(data_cfg["electronic_base_dir"]),
        distractor_manifest_path=Path(data_cfg["distractor_manifest_path"]),
        distractor_base_dir=Path(data_cfg["distractor_base_dir"]),
        transform=get_transforms("val", data_cfg["image_size"]),
    )

    train_loader = DataLoader(
        train_ds,
        batch_size=data_cfg["batch_size"],
        shuffle=True,
        num_workers=data_cfg.get("num_workers", 0),
        pin_memory=data_cfg.get("pin_memory", True) and device.type == "cuda",
    )
    val_loader = DataLoader(
        val_ds,
        batch_size=data_cfg["batch_size"],
        shuffle=False,
        num_workers=data_cfg.get("num_workers", 0),
        pin_memory=data_cfg.get("pin_memory", True) and device.type == "cuda",
    )

    arch_cfg = cfg["architecture"]
    model = EWasteClassifier(
        num_categories=arch_cfg["num_categories"],
        num_conditions=arch_cfg["num_conditions"],
        num_semantic_classes=arch_cfg["num_semantic_classes"],
        pretrained=arch_cfg.get("pretrained", True) if not dry_run else False,
    ).to(device)

    loss_cfg = cfg["loss"]
    if loss_cfg.get("use_class_weights", True):
        sem_weights = compute_class_weights([r["semantic_label"] for r in train_ds.records], 2).to(device)
        cat_weights = compute_class_weights([r["category_label"] for r in train_ds.records], 5).to(device)
    else:
        sem_weights, cat_weights = None, None

    sem_criterion = nn.CrossEntropyLoss(weight=sem_weights)
    cat_criterion = nn.CrossEntropyLoss(weight=cat_weights, ignore_index=-1)

    if dry_run:
        images, sem_targets, cat_targets = next(iter(train_loader))
        images, sem_targets, cat_targets = images.to(device), sem_targets.to(device), cat_targets.to(device)
        cat_logits, _, sem_logits = model(images)
        loss, sem_l, cat_l = compute_joint_loss(
            cat_logits, sem_logits, cat_targets, sem_targets,
            cat_criterion, sem_criterion,
            sem_weight=loss_cfg["semantic_weight"],
            cat_weight=loss_cfg["category_weight"],
        )
        loss.backward()
        print(f"[DRY-RUN OK] Device={device}, Train={len(train_ds)}, Val={len(val_ds)}, Loss={loss.item():.4f}")
        return

    train_cfg = cfg["training"]
    warmup_epochs = train_cfg["warmup_epochs"]
    total_epochs = warmup_epochs + train_cfg["joint_epochs"]
    patience = train_cfg["early_stopping_patience"]

    set_backbone_trainable(model, False)
    optimizer = optim.AdamW(
        filter(lambda p: p.requires_grad, model.parameters()),
        lr=train_cfg["warmup_lr"],
        weight_decay=train_cfg["weight_decay"],
    )
    scheduler = optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=total_epochs)

    start_epoch = 1
    best_val_loss = float("inf")
    patience_counter = 0
    history: List[Dict] = []

    if resume_path is not None and resume_path.exists():
        ckpt = load_checkpoint(resume_path, model, optimizer, scheduler, device)
        start_epoch = ckpt["epoch"] + 1
        best_val_loss = ckpt["best_val_loss"]
        patience_counter = ckpt["patience_counter"]
        history = ckpt.get("history", [])

    out_cfg = cfg["outputs"]
    cand_dir = Path(out_cfg["candidate_dir"])
    best_path = cand_dir / out_cfg["best_checkpoint_name"]
    latest_path = cand_dir / out_cfg["latest_checkpoint_name"]
    log_path = Path(out_cfg["log_dir"]) / out_cfg["history_filename"]
    log_path.parent.mkdir(parents=True, exist_ok=True)

    if device.type == "cuda":
        torch.cuda.reset_peak_memory_stats(device)
    train_start_time = time.time()

    for epoch in range(start_epoch, total_epochs + 1):
        epoch_start = time.time()
        if epoch == warmup_epochs + 1:
            set_backbone_trainable(model, True)
            optimizer = optim.AdamW(
                [
                    {"params": model.backbone.parameters(), "lr": train_cfg["joint_lr"] * train_cfg["backbone_lr_multiplier"]},
                    {"params": model.feature_layer.parameters(), "lr": train_cfg["joint_lr"]},
                    {"params": model.semantic_head.parameters(), "lr": train_cfg["joint_lr"]},
                    {"params": model.category_head.parameters(), "lr": train_cfg["joint_lr"]},
                ],
                weight_decay=train_cfg["weight_decay"],
            )
            scheduler = optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=max(total_epochs - warmup_epochs, 1))

        train_metrics = run_epoch(
            model, train_loader, cat_criterion, sem_criterion, device,
            loss_cfg["semantic_weight"], loss_cfg["category_weight"], optimizer=optimizer
        )
        val_metrics = run_epoch(
            model, val_loader, cat_criterion, sem_criterion, device,
            loss_cfg["semantic_weight"], loss_cfg["category_weight"], optimizer=None
        )
        scheduler.step()

        peak_vram_mb = (
            torch.cuda.max_memory_allocated(device) / (1024 * 1024)
            if device.type == "cuda"
            else 0.0
        )
        phase_name = "warmup" if epoch <= warmup_epochs else "joint"
        record = {
            "epoch": epoch,
            "phase": phase_name,
            "epoch_seconds": round(time.time() - epoch_start, 2),
            "peak_vram_mb": round(peak_vram_mb, 2),
            "train": train_metrics,
            "val": val_metrics,
        }
        history.append(record)
        with open(log_path, "w", encoding="utf-8") as f:
            json.dump(history, f, indent=2)

        print(
            f"Epoch {epoch:02d}/{total_epochs} [{phase_name}] "
            f"TrainLoss={train_metrics['loss']:.4f} ValLoss={val_metrics['loss']:.4f} "
            f"ValSemAcc={val_metrics['sem_acc']:.2%} ValCatAcc={val_metrics['cat_acc']:.2%} "
            f"VRAM={peak_vram_mb:.1f}MB"
        )

        if val_metrics["loss"] < best_val_loss:
            best_val_loss = val_metrics["loss"]
            patience_counter = 0
            save_checkpoint(best_path, model, optimizer, scheduler, epoch, best_val_loss, patience_counter, cfg, history)
        else:
            patience_counter += 1

        save_checkpoint(latest_path, model, optimizer, scheduler, epoch, best_val_loss, patience_counter, cfg, history)
        if patience_counter >= patience:
            print(f"Early stopping triggered at epoch {epoch} (patience={patience}).")
            break

    total_duration = round(time.time() - train_start_time, 2)
    print(f"Training finished in {total_duration}s. Best val_loss={best_val_loss:.4f}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Stage 3/4 Joint E-Waste Training Pipeline")
    parser.add_argument("--config", type=Path, default=Path("ml/train_config.yaml"))
    parser.add_argument("--resume", type=Path, default=None)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    train_from_config(args.config, resume_path=args.resume, dry_run=args.dry_run)
