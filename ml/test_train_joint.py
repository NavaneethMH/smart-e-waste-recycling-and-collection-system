"""
Automated unit tests for Stage 3 Joint Multi-Task Training Pipeline (ml/train_joint.py).
Covers preprocessing, class mappings, test-split lock, joint loss, backbone freezing,
and resumable checkpoint roundtrip without modifying production weights.
"""

import tempfile
import unittest
from pathlib import Path

import torch
import torch.nn as nn
import torch.optim as optim
from PIL import Image

from ml.models.model import EWasteClassifier
from ml.train_joint import (
    CATEGORY_MAP,
    SEMANTIC_MAP,
    JointEWasteDataset,
    compute_class_weights,
    compute_joint_loss,
    get_transforms,
    load_checkpoint,
    save_checkpoint,
    set_backbone_trainable,
)


class TestTrainJointPipeline(unittest.TestCase):
    def test_class_mappings(self):
        self.assertEqual(
            CATEGORY_MAP,
            {"phones": 0, "computers": 1, "tvs": 2, "cables": 3, "appliances": 4},
        )
        self.assertEqual(SEMANTIC_MAP, {"non_electronic": 0, "electronic": 1})

    def test_preprocessing_transforms(self):
        img = Image.new("RGB", (300, 300), color=(120, 150, 180))
        val_tf = get_transforms("val", image_size=224)
        train_tf = get_transforms("train", image_size=224)

        val_t1 = val_tf(img)
        val_t2 = val_tf(img)
        train_t = train_tf(img)

        self.assertEqual(tuple(val_t1.shape), (3, 224, 224))
        self.assertEqual(tuple(train_t.shape), (3, 224, 224))
        self.assertTrue(torch.allclose(val_t1, val_t2))

    def test_locked_test_split_rejected(self):
        with self.assertRaises(ValueError):
            JointEWasteDataset(
                split="test",
                manifest_path=Path("ml/data/dataset_manifest_v2_1.csv"),
                electronic_base_dir=Path("ml/data_v2"),
            )

    def test_joint_loss_and_condition_exclusion(self):
        model = EWasteClassifier(num_categories=5, num_conditions=3, num_semantic_classes=2, pretrained=False)
        x = torch.randn(4, 3, 224, 224)
        cat_logits, cond_logits, sem_logits = model(x)

        sem_targets = torch.tensor([1, 1, 0, 0], dtype=torch.long)
        cat_targets = torch.tensor([0, 3, -1, -1], dtype=torch.long)

        sem_crit = nn.CrossEntropyLoss()
        cat_crit = nn.CrossEntropyLoss(ignore_index=-1)

        total_loss, sem_loss, cat_loss = compute_joint_loss(
            cat_logits, sem_logits, cat_targets, sem_targets, cat_crit, sem_crit
        )
        self.assertGreater(total_loss.item(), 0.0)
        self.assertGreater(sem_loss.item(), 0.0)
        self.assertGreater(cat_loss.item(), 0.0)

        total_loss.backward()
        # Condition head must receive zero gradients
        self.assertIsNone(model.condition_head.weight.grad)

        # All non-electronic batch should yield cat_loss == 0.0
        all_neg_cat = torch.tensor([-1, -1, -1, -1], dtype=torch.long)
        _, _, cat_loss_neg = compute_joint_loss(
            cat_logits.detach(), sem_logits.detach(), all_neg_cat, sem_targets, cat_crit, sem_crit
        )
        self.assertEqual(cat_loss_neg.item(), 0.0)

    def test_backbone_freeze_and_unfreeze(self):
        model = EWasteClassifier(pretrained=False)
        set_backbone_trainable(model, False)
        self.assertFalse(any(p.requires_grad for p in model.backbone.parameters()))
        set_backbone_trainable(model, True)
        self.assertTrue(all(p.requires_grad for p in model.backbone.parameters()))

    def test_class_weights(self):
        w = compute_class_weights([0, 0, 1], num_classes=2)
        self.assertAlmostEqual(w.mean().item(), 1.0, places=5)
        self.assertGreater(w[1].item(), w[0].item())

    def test_checkpoint_save_and_load_roundtrip(self):
        model = EWasteClassifier(pretrained=False)
        opt = optim.AdamW(model.parameters(), lr=1e-3)
        sched = optim.lr_scheduler.CosineAnnealingLR(opt, T_max=10)

        with tempfile.TemporaryDirectory() as tmpdir:
            ckpt_path = Path(tmpdir) / "ckpt.pt"
            save_checkpoint(
                ckpt_path, model, opt, sched,
                epoch=2, best_val_loss=0.45, patience_counter=1,
                config={"seed": 42}, history=[{"epoch": 1}],
            )
            self.assertTrue(ckpt_path.exists())

            model2 = EWasteClassifier(pretrained=False)
            opt2 = optim.AdamW(model2.parameters(), lr=1e-3)
            sched2 = optim.lr_scheduler.CosineAnnealingLR(opt2, T_max=10)
            loaded = load_checkpoint(ckpt_path, model2, opt2, sched2)

            self.assertEqual(loaded["epoch"], 2)
            self.assertAlmostEqual(loaded["best_val_loss"], 0.45)
            self.assertEqual(loaded["patience_counter"], 1)


if __name__ == "__main__":
    unittest.main()
