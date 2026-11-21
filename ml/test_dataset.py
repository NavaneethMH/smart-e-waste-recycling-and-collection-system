"""
Unit tests for Phase 1 dataset validation and utilities.
"""

import unittest
import numpy as np
from pathlib import Path
from ml.data_utils import (
    validate_image_file, preprocess_image, verify_dataset_structure,
    evaluate_image_content_eligibility, SUPPORTED_CATEGORIES
)

class TestDatasetProtocol(unittest.TestCase):
    def test_verify_structure(self):
        report = verify_dataset_structure("ml/data")
        self.assertEqual(len(report["errors"]), 0, f"Dataset structure errors: {report['errors']}")
        self.assertEqual(report["total_images"], 80)
        for split in ["train", "val", "test"]:
            self.assertIn(split, report["splits"])
            for cat in SUPPORTED_CATEGORIES:
                self.assertGreater(report["splits"][split][cat], 0)

    def test_image_validation(self):
        sample_img = "ml/data/train/phones/IMG_00001.jpg"
        is_valid, msg, meta = validate_image_file(sample_img)
        self.assertTrue(is_valid, msg)
        self.assertEqual(meta["width"], 256)
        self.assertEqual(meta["height"], 256)
        self.assertFalse(meta["is_too_dark"])

    def test_image_preprocessing(self):
        sample_img = "ml/data/train/phones/IMG_00001.jpg"
        processed = preprocess_image(sample_img, target_size=(224, 224), normalize_imagenet=True)
        self.assertEqual(processed.shape, (224, 224, 3))

    def test_content_eligibility_three_tier_outcomes(self):
        sample_img = "ml/data/train/phones/IMG_00001.jpg"
        
        # 1. High confidence e-waste -> ACCEPTED
        outcome, msg, meta = evaluate_image_content_eligibility(sample_img, confidence_score=0.88)
        self.assertEqual(outcome, "ACCEPTED")

        # 2. Borderline / ambiguous confidence -> REVIEW_REQUIRED
        outcome, msg, meta = evaluate_image_content_eligibility(sample_img, confidence_score=0.55)
        self.assertEqual(outcome, "REVIEW_REQUIRED")
        self.assertIn("manual review required", msg.lower())

        # 3. Low confidence / unrelated content -> REJECTED
        outcome, msg, meta = evaluate_image_content_eligibility(sample_img, confidence_score=0.25)
        self.assertEqual(outcome, "REJECTED")
        self.assertIn("unrelated", msg.lower())

        # 4. Completely black / solid blank image -> REJECTED
        blank_img = np.zeros((256, 256, 3), dtype=np.uint8)
        outcome, msg, meta = evaluate_image_content_eligibility(blank_img)
        self.assertEqual(outcome, "REJECTED")


if __name__ == "__main__":
    unittest.main()
