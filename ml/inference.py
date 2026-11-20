"""
Inference pipeline for Smart E-Waste Recycling and Collection System.
Loads PyTorch ResNet18 model weights, processes multiple uploaded images,
calculates category and visible condition confidence, and flags for manual review if below threshold.
"""

import os
import torch
import torch.nn.functional as F
from PIL import Image
from pathlib import Path
from typing import List, Dict, Any
from torchvision import transforms
from ml.models.model import EWasteClassifier
from ml.data_utils import validate_image_file

CATEGORY_LABELS = ["phones", "computers", "tvs", "cables", "appliances"]
CONDITION_LABELS = ["good", "mild", "damaged"]
DEFAULT_THRESHOLD = 0.70

class EWasteInferencePipeline:
    def __init__(self, weights_path: str = "ml/weights/ewaste_resnet18.pth", confidence_threshold: float = DEFAULT_THRESHOLD):
        self.weights_path = Path(weights_path)
        self.confidence_threshold = confidence_threshold
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

        self.model = EWasteClassifier(num_categories=len(CATEGORY_LABELS), num_conditions=len(CONDITION_LABELS), pretrained=False)
        if self.weights_path.exists():
            self.model.load_state_dict(torch.load(str(self.weights_path), map_location=self.device))
        self.model.to(self.device)
        self.model.eval()

        self.transform = transforms.Compose([
            transforms.Resize((224, 224)),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
        ])

    def assess_single_image(self, image_path: str) -> Dict[str, Any]:
        """
        Validate image with OpenCV, then run model inference.
        """
        is_valid, err_msg, meta = validate_image_file(image_path)
        if not is_valid:
            return {
                "image_path": str(image_path),
                "is_valid": False,
                "error": err_msg,
                "manual_review_required": True,
                "review_reason": f"Image quality validation failure: {err_msg}"
            }

        img = Image.open(image_path).convert("RGB")
        tensor = self.transform(img).unsqueeze(0).to(self.device)

        with torch.no_grad():
            cat_logits, cond_logits = self.model(tensor)
            cat_probs = F.softmax(cat_logits, dim=1).cpu().numpy()[0]
            cond_probs = F.softmax(cond_logits, dim=1).cpu().numpy()[0]

        pred_cat_idx = int(cat_probs.argmax())
        cat_conf = float(cat_probs[pred_cat_idx])
        pred_cat = CATEGORY_LABELS[pred_cat_idx]

        pred_cond_idx = int(cond_probs.argmax())
        cond_conf = float(cond_probs[pred_cond_idx])
        pred_cond = CONDITION_LABELS[pred_cond_idx]

        combined_conf = round((cat_conf + cond_conf) / 2.0, 4)
        manual_review = combined_conf < self.confidence_threshold

        review_notes = (
            f"Confidence {combined_conf:.2f} is below required threshold ({self.confidence_threshold:.2f})."
            if manual_review else "Confidence meets threshold."
        )

        return {
            "image_path": str(image_path),
            "is_valid": True,
            "predicted_category": pred_cat,
            "category_confidence": round(cat_conf, 4),
            "visible_condition": pred_cond,
            "condition_confidence": round(cond_conf, 4),
            "combined_confidence": combined_conf,
            "manual_review_required": manual_review,
            "review_notes": review_notes,
            "metadata": meta
        }

    def assess_multi_angle_item(self, image_paths: List[str]) -> Dict[str, Any]:
        """
        Aggregates assessments across multiple views of the same physical item.
        """
        if not image_paths:
            return {
                "success": False,
                "error": "No images provided",
                "manual_review_required": True
            }

        results = [self.assess_single_image(p) for p in image_paths]
        valid_results = [r for r in results if r.get("is_valid", False)]

        if not valid_results:
            return {
                "success": False,
                "error": "All uploaded images failed quality validation",
                "manual_review_required": True,
                "image_results": results
            }

        # Aggregate category & condition scores across valid images
        cat_votes = {}
        cond_votes = {}
        total_conf = 0.0

        for r in valid_results:
            cat = r["predicted_category"]
            cat_votes[cat] = cat_votes.get(cat, 0.0) + r["category_confidence"]

            cond = r["visible_condition"]
            # Conservative condition aggregation: prioritize severe damage if visible in any angle
            cond_rank = {"good": 1, "mild": 2, "damaged": 3}
            cond_votes[cond] = cond_votes.get(cond, 0) + cond_rank[cond]

            total_conf += r["combined_confidence"]

        final_category = max(cat_votes, key=cat_votes.get)
        final_condition = max(cond_votes, key=cond_votes.get)
        avg_confidence = round(total_conf / len(valid_results), 4)

        manual_review = avg_confidence < self.confidence_threshold or any(r["manual_review_required"] for r in valid_results)

        return {
            "success": True,
            "predicted_category": final_category,
            "visible_condition": final_condition,
            "confidence_score": avg_confidence,
            "manual_review_required": manual_review,
            "total_views_analyzed": len(valid_results),
            "individual_view_assessments": results
        }
