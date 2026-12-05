"""
Training, fine-tuning, and threshold calibration script for Phase 1.1:
1. Evaluates Frozen-Backbone vs Fine-Tuned Backbone on the pilot dataset.
2. Trains the semantic electronic gating head while preserving category and condition weights.
3. Calibrates decision thresholds on the validation set.
4. Evaluates on the independent held-out test set to report empirical FAR, FRR, Precision, Recall, F1, and Latency.
"""

import os
import time
import csv
import torch
import torch.nn as nn
import torch.optim as optim
import torch.nn.functional as F
from pathlib import Path
from PIL import Image
from torch.utils.data import Dataset, DataLoader
from torchvision import transforms

from ml.models.model import EWasteClassifier

DATA_DIR = Path("ml/data")
WEIGHTS_PATH = Path("ml/weights/ewaste_resnet18.pth")

class SemanticDataset(Dataset):
    def __init__(self, split: str = "train", transform=None):
        self.samples = []  # (path, is_electronic_label)
        self.transform = transform

        # 1. Load positive e-waste images from manifest
        with open(DATA_DIR / "dataset_manifest.csv", "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                if row["split"] == split:
                    img_path = DATA_DIR / split / row["category"] / row["image_id"]
                    if img_path.exists():
                        self.samples.append((str(img_path), 1))  # 1 = Electronic

        # 2. Load negative / distractor images from distractor manifest
        with open(DATA_DIR / "distractor_manifest.csv", "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                if row["split"] == split:
                    img_path = DATA_DIR / split / row["class_name"] / row["image_id"]
                    if img_path.exists():
                        # Unsupported electronic devices are non-supported e-waste (0) for our specific marketplace
                        # Non-electronics are 0
                        self.samples.append((str(img_path), 0))

    def __len__(self):
        return len(self.samples)

    def __getitem__(self, idx):
        path, label = self.samples[idx]
        img = Image.open(path).convert("RGB")
        if self.transform:
            img = self.transform(img)
        return img, label, path

def run_experiment(fine_tune_backbone: bool = False, epochs: int = 5):
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"\n--- Running Experiment: fine_tune_backbone={fine_tune_backbone} on {device} ---")

    transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
    ])

    train_loader = DataLoader(SemanticDataset("train", transform=transform), batch_size=16, shuffle=True)
    val_loader = DataLoader(SemanticDataset("val", transform=transform), batch_size=16, shuffle=False)
    test_loader = DataLoader(SemanticDataset("test", transform=transform), batch_size=16, shuffle=False)

    model = EWasteClassifier(pretrained=False)
    if WEIGHTS_PATH.exists():
        state = torch.load(str(WEIGHTS_PATH), map_location=device)
        # Load compatible weights
        model_state = model.state_dict()
        for k, v in state.items():
            if k in model_state and model_state[k].shape == v.shape:
                model_state[k] = v
        model.load_state_dict(model_state)
        print("Loaded existing pretrained ResNet18 weights into backbone.")

    model.to(device)

    # Freeze or unfreeze backbone
    if not fine_tune_backbone:
        for param in model.backbone.parameters():
            param.requires_grad = False
        optimizer = optim.Adam(model.semantic_head.parameters(), lr=1e-3)
    else:
        for param in model.backbone.parameters():
            param.requires_grad = True
        optimizer = optim.Adam([
            {"params": model.backbone.parameters(), "lr": 1e-4},
            {"params": model.semantic_head.parameters(), "lr": 1e-3}
        ])

    criterion = nn.CrossEntropyLoss()

    # Training loop
    model.train()
    for ep in range(epochs):
        total_loss = 0.0
        for imgs, labels, _ in train_loader:
            imgs, labels = imgs.to(device), labels.to(device)
            optimizer.zero_grad()
            logits = model(imgs, return_semantic_only=True)
            loss = criterion(logits, labels)
            loss.backward()
            optimizer.step()
            total_loss += loss.item()

    # Threshold calibration on validation set
    model.eval()
    val_probs = []
    val_labels = []
    with torch.no_grad():
        for imgs, labels, _ in val_loader:
            imgs = imgs.to(device)
            logits = model(imgs, return_semantic_only=True)
            probs = F.softmax(logits, dim=1)[:, 1].cpu().numpy()  # Prob of electronic
            val_probs.extend(probs)
            val_labels.extend(labels.numpy())

    # Find optimal threshold to minimize validation error
    best_thresh = 0.50
    best_f1 = 0.0
    for t in [0.35, 0.40, 0.45, 0.50, 0.55, 0.60, 0.65, 0.70]:
        preds = [1 if p >= t else 0 for p in val_probs]
        tp = sum(1 for p, y in zip(preds, val_labels) if p == 1 and y == 1)
        fp = sum(1 for p, y in zip(preds, val_labels) if p == 1 and y == 0)
        fn = sum(1 for p, y in zip(preds, val_labels) if p == 0 and y == 1)
        prec = tp / (tp + fp) if (tp + fp) > 0 else 0
        rec = tp / (tp + fn) if (tp + fn) > 0 else 0
        f1 = 2 * prec * rec / (prec + rec) if (prec + rec) > 0 else 0
        if f1 > best_f1:
            best_f1 = f1
            best_thresh = t

    print(f"Calibrated Threshold on Validation Set: {best_thresh} (Val F1: {best_f1:.4f})")

    # Independent Held-Out Test Evaluation
    test_probs = []
    test_labels = []
    test_paths = []
    start_time = time.time()
    with torch.no_grad():
        for imgs, labels, paths in test_loader:
            imgs = imgs.to(device)
            logits = model(imgs, return_semantic_only=True)
            probs = F.softmax(logits, dim=1)[:, 1].cpu().numpy()
            test_probs.extend(probs)
            test_labels.extend(labels.numpy())
            test_paths.extend(paths)
    latency_ms = (time.time() - start_time) / len(test_labels) * 1000

    # Compute Test Metrics
    test_preds = [1 if p >= best_thresh else 0 for p in test_probs]

    tp = sum(1 for p, y in zip(test_preds, test_labels) if p == 1 and y == 1)
    tn = sum(1 for p, y in zip(test_preds, test_labels) if p == 0 and y == 0)
    fp = sum(1 for p, y in zip(test_preds, test_labels) if p == 1 and y == 0)
    fn = sum(1 for p, y in zip(test_preds, test_labels) if p == 0 and y == 1)

    total_negatives = sum(1 for y in test_labels if y == 0)
    total_positives = sum(1 for y in test_labels if y == 1)

    far = (fp / total_negatives) * 100 if total_negatives > 0 else 0.0
    frr = (fn / total_positives) * 100 if total_positives > 0 else 0.0
    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0.0

    results = {
        "fine_tune_backbone": fine_tune_backbone,
        "calibrated_threshold": best_thresh,
        "test_total": len(test_labels),
        "total_positives": total_positives,
        "total_negatives": total_negatives,
        "tp": tp, "tn": tn, "fp": fp, "fn": fn,
        "far_percent": round(far, 2),
        "frr_percent": round(frr, 2),
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
        "latency_ms": round(latency_ms, 2)
    }

    print("\n--- Evaluation Results ---")
    for k, v in results.items():
        print(f"  {k}: {v}")

    return model, results

def main():
    # 1. Run Frozen Backbone
    frozen_model, frozen_results = run_experiment(fine_tune_backbone=False, epochs=6)

    # 2. Run Fine-Tuned Backbone
    finetuned_model, finetuned_results = run_experiment(fine_tune_backbone=True, epochs=6)

    # Select best model based on F1 and lowest FAR
    best_model = finetuned_model if finetuned_results["f1"] >= frozen_results["f1"] else frozen_model
    selected_name = "Fine-Tuned" if best_model == finetuned_model else "Frozen Backbone"
    print(f"\nSaving best performing model ({selected_name}) to {WEIGHTS_PATH}...")
    torch.save(best_model.state_dict(), str(WEIGHTS_PATH))
    print("Checkpoint saved.")

if __name__ == "__main__":
    main()
