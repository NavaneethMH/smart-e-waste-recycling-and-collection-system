"""
Unit tests for Phase 3: AI/ML model architecture, training, and multi-angle inference.
"""

import unittest
import torch
from pathlib import Path
from ml.models.model import EWasteClassifier
from ml.inference import EWasteInferencePipeline

class TestAIMLPipeline(unittest.TestCase):
    def test_model_forward_pass(self):
        model = EWasteClassifier(num_categories=5, num_conditions=3, num_semantic_classes=2, pretrained=False)
        model.eval()
        dummy_input = torch.randn(2, 3, 224, 224)
        cat_logits, cond_logits, semantic_logits = model(dummy_input)

        self.assertEqual(cat_logits.shape, (2, 5))
        self.assertEqual(cond_logits.shape, (2, 3))
        self.assertEqual(semantic_logits.shape, (2, 2))

    def test_inference_pipeline_single_and_multi_angle(self):
        pipeline = EWasteInferencePipeline(weights_path="ml/weights/ewaste_resnet18.pth")

        # Test single image assessment
        img_front = "ml/data/test/phones/IMG_00061.jpg"
        res_single = pipeline.assess_single_image(img_front)
        self.assertTrue(res_single["is_valid"])
        self.assertIn(res_single["predicted_category"], ["phones", "computers", "tvs", "cables", "appliances"])
        self.assertIn(res_single["visible_condition"], ["good", "mild", "damaged"])
        self.assertIsInstance(res_single["combined_confidence"], float)

        # Test multi-angle aggregation
        img_rear = "ml/data/test/phones/IMG_00062.jpg"
        res_multi = pipeline.assess_multi_angle_item([img_front, img_rear])
        self.assertTrue(res_multi["success"])
        self.assertEqual(res_multi["total_views_analyzed"], 2)
        self.assertIn("predicted_category", res_multi)
        self.assertIn("visible_condition", res_multi)
        self.assertIn("confidence_score", res_multi)
        self.assertIn("manual_review_required", res_multi)

if __name__ == "__main__":
    unittest.main()
