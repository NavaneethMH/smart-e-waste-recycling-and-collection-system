"""
Unit tests for Phase 1 dataset validation and utilities.
"""

import unittest
from pathlib import Path
from ml.data_utils import validate_image_file, preprocess_image, verify_dataset_structure, SUPPORTED_CATEGORIES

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

if __name__ == "__main__":
    unittest.main()
