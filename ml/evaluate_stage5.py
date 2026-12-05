"""
Stage 5: Independent Evaluation Script for Candidate Checkpoint.
Evaluates ml/weights/candidates/ewaste_resnet18_v2_candidate_best.pt
on the locked 45-image test partition (dataset_manifest_v2_1.csv) and
non-electronic test distractors (distractor_manifest.csv).

STRICT SAFEGUARDS:
- Test partition is read-only for final evaluation only.
- Calibration (ECE) is measured without tuning thresholds on test data.
- Condition head metrics are strictly excluded.
"""

import hashlib
import json
import math
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
import pandas as pd
import torch
import torch.nn.functional as F
from PIL import Image
from torch.utils.data import DataLoader, Dataset

from ml.models.model import EWasteClassifier
from ml.train_joint import CATEGORY_MAP, SEMANTIC_MAP, get_transforms, load_checkpoint


class EvalDataset(Dataset):
    """Read-only evaluation dataset for val or locked test split."""

    def __init__(
        self,
        split: str,
        manifest_path: Path,
        electronic_base_dir: Path,
        distractor_manifest_path: Path,
        distractor_base_dir: Path,
        transform,
    ):
        self.records: List[Dict] = []
        self.transform = transform

        df_elec = pd.read_csv(manifest_path)
        df_elec = df_elec[df_elec["split"] == split].reset_index(drop=True)
        for _, row in df_elec.iterrows():
            self.records.append({
                "image_id": row["image_id"],
                "path": electronic_base_dir / split / row["category"] / row["image_id"],
                "semantic_label": SEMANTIC_MAP["electronic"],
                "category_label": CATEGORY_MAP[row["category"]],
                "category_name": row["category"],
                "source": row.get("source", "unknown"),
                "source_class": row.get("source_class", "unknown"),
            })

        if distractor_manifest_path.exists():
            df_dist = pd.read_csv(distractor_manifest_path)
            df_dist = df_dist[df_dist["split"] == split].reset_index(drop=True)
            for _, row in df_dist.iterrows():
                self.records.append({
                    "image_id": row["image_id"],
                    "path": distractor_base_dir / split / row["class_name"] / row["image_id"],
                    "semantic_label": SEMANTIC_MAP["non_electronic"],
                    "category_label": -1,
                    "category_name": "non_electronic",
                    "source": row.get("source", "distractor"),
                    "source_class": row.get("class_name", "distractor"),
                })

    def __len__(self) -> int:
        return len(self.records)

    def __getitem__(self, idx: int):
        rec = self.records[idx]
        img = Image.open(rec["path"]).convert("RGB")
        if self.transform:
            img = self.transform(img)
        return img, rec["semantic_label"], rec["category_label"], idx


def wilson_ci(k: int, n: int, z: float = 1.96) -> Tuple[float, float]:
    """95% Wilson score confidence interval for proportion k/n."""
    if n == 0:
        return 0.0, 0.0
    p = k / n
    denom = 1.0 + (z ** 2) / n
    center = (p + (z ** 2) / (2 * n)) / denom
    half = (z * math.sqrt((p * (1 - p) + (z ** 2) / (4 * n)) / n)) / denom
    return max(0.0, center - half), min(1.0, center + half)


def compute_ece(probs: np.ndarray, labels: np.ndarray, n_bins: int = 10) -> float:
    """Compute Expected Calibration Error (ECE)."""
    confidences = probs.max(axis=1)
    predictions = probs.argmax(axis=1)
    accuracies = (predictions == labels).astype(float)
    bin_boundaries = np.linspace(0.0, 1.0, n_bins + 1)
    ece = 0.0
    for i in range(n_bins):
        mask = (confidences > bin_boundaries[i]) & (confidences <= bin_boundaries[i + 1])
        if mask.any():
            ece += (mask.sum() / len(labels)) * abs(accuracies[mask].mean() - confidences[mask].mean())
    return float(ece)


def compute_classification_metrics(y_true: List[int], y_pred: List[int], class_names: List[str]) -> Dict:
    cm = np.zeros((len(class_names), len(class_names)), dtype=int)
    for t, p in zip(y_true, y_pred):
        cm[t, p] += 1
    per_class = {}
    for i, name in enumerate(class_names):
        tp = int(cm[i, i])
        fp = int(cm[:, i].sum() - tp)
        fn = int(cm[i, :].sum() - tp)
        sup = int(cm[i, :].sum())
        prec = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        rec = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = 2 * prec * rec / (prec + rec) if (prec + rec) > 0 else 0.0
        per_class[name] = {
            "precision": round(prec, 4),
            "recall": round(rec, 4),
            "f1": round(f1, 4),
            "support": sup,
        }
    total = int(cm.sum())
    correct = int(np.trace(cm))
    acc = correct / total if total > 0 else 0.0
    ci_low, ci_high = wilson_ci(correct, total)
    macro_f1 = float(np.mean([v["f1"] for v in per_class.values()]))
    weighted_f1 = float(sum(v["f1"] * v["support"] for v in per_class.values()) / max(total, 1))
    return {
        "accuracy": round(acc, 4),
        "correct": correct,
        "total": total,
        "wilson_95_ci": [round(ci_low, 4), round(ci_high, 4)],
        "macro_f1": round(macro_f1, 4),
        "weighted_f1": round(weighted_f1, 4),
        "per_class": per_class,
        "confusion_matrix": cm.tolist(),
    }


def main():
    ckpt_path = Path("ml/weights/candidates/ewaste_resnet18_v2_candidate_best.pt")
    ckpt_sha256 = hashlib.sha256(ckpt_path.read_bytes()).hexdigest()
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    model = EWasteClassifier(num_categories=5, num_conditions=3, num_semantic_classes=2, pretrained=False).to(device)
    ckpt = load_checkpoint(ckpt_path, model, device=device)
    model.eval()

    test_ds = EvalDataset(
        split="test",
        manifest_path=Path("ml/data/dataset_manifest_v2_1.csv"),
        electronic_base_dir=Path("ml/data_v2"),
        distractor_manifest_path=Path("ml/data/distractor_manifest.csv"),
        distractor_base_dir=Path("ml/data"),
        transform=get_transforms("val", 224),
    )
    test_loader = DataLoader(test_ds, batch_size=8, shuffle=False)

    sem_trues, sem_preds, sem_probs_list = [], [], []
    cat_trues, cat_preds, cat_probs_list = [], [], []
    misclassified = []
    cat_names = [k for k, _ in sorted(CATEGORY_MAP.items(), key=lambda x: x[1])]

    with torch.no_grad():
        for imgs, s_t, c_t, idxs in test_loader:
            imgs = imgs.to(device)
            c_log, _cond_log, s_log = model(imgs)
            s_prob = F.softmax(s_log, dim=1).cpu().numpy()
            c_prob = F.softmax(c_log, dim=1).cpu().numpy()

            for i in range(len(idxs)):
                rec = test_ds.records[int(idxs[i])]
                s_true = int(s_t[i])
                s_pred = int(s_prob[i].argmax())
                sem_trues.append(s_true)
                sem_preds.append(s_pred)
                sem_probs_list.append(s_prob[i])

                c_true = int(c_t[i])
                if c_true != -1:
                    c_pred = int(c_prob[i].argmax())
                    cat_trues.append(c_true)
                    cat_preds.append(c_pred)
                    cat_probs_list.append(c_prob[i])
                    if c_pred != c_true:
                        misclassified.append({
                            "image_id": rec["image_id"],
                            "source": rec["source"],
                            "source_class": rec["source_class"],
                            "true_category": cat_names[c_true],
                            "pred_category": cat_names[c_pred],
                            "confidence": round(float(c_prob[i][c_pred]), 4),
                        })

    sem_metrics = compute_classification_metrics(sem_trues, sem_preds, ["non_electronic", "electronic"])
    cat_metrics = compute_classification_metrics(cat_trues, cat_preds, cat_names)
    cat_ece = compute_ece(np.array(cat_probs_list), np.array(cat_trues), n_bins=10)
    sem_ece = compute_ece(np.array(sem_probs_list), np.array(sem_trues), n_bins=10)

    results = {
        "checkpoint": {
            "path": str(ckpt_path),
            "sha256": ckpt_sha256,
            "epoch": ckpt["epoch"],
            "val_loss": round(float(ckpt["best_val_loss"]), 4),
        },
        "semantic_test_metrics": sem_metrics,
        "category_test_metrics": cat_metrics,
        "calibration": {
            "category_ece": round(cat_ece, 4),
            "semantic_ece": round(sem_ece, 4),
        },
        "misclassified_category_samples": misclassified,
    }

    out_path = Path("ml/logs/stage5_evaluation_results.json")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)

    print(f"Checkpoint: {ckpt_path} (epoch {ckpt['epoch']}, sha256={ckpt_sha256[:16]})")
    print(f"Semantic Test Acc: {sem_metrics['accuracy']:.2%} (FP={sem_metrics['confusion_matrix'][0][1]}, FN={sem_metrics['confusion_matrix'][1][0]})")
    print(f"Category Test Acc: {cat_metrics['accuracy']:.2%} (95% CI: {cat_metrics['wilson_95_ci']}), Macro-F1: {cat_metrics['macro_f1']:.4f}")
    print(f"ECE: Category={cat_ece:.4f}, Semantic={sem_ece:.4f}")
    print(f"Misclassified ({len(misclassified)}):", misclassified)


if __name__ == "__main__":
    main()
