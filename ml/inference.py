"""
Inference pipeline for Smart E-Waste Recycling and Collection System.
Loads PyTorch ResNet18 model weights with semantic gating head,
processes multiple uploaded images, performs OpenCV quality checks and semantic content validation,
calculates category and visible condition, and flags or rejects invalid content.
"""

import os
import torch
import torch.nn.functional as F
from PIL import Image
from pathlib import Path
from typing import List, Dict, Any
from torchvision import transforms
from ml.models.model import EWasteClassifier
from ml.data_utils import evaluate_image_content_eligibility

CATEGORY_LABELS = ["phones", "computers", "tvs", "cables", "appliances"]
CONDITION_LABELS = ["good", "mild", "damaged"]
DEFAULT_THRESHOLD = 0.70
SEMANTIC_ACCEPT_THRESHOLD = 0.70
SEMANTIC_REVIEW_THRESHOLD = 0.35

class EWasteInferencePipeline:
    def __init__(self, weights_path: str = "ml/weights/ewaste_resnet18.pth", confidence_threshold: float = DEFAULT_THRESHOLD):
        self.weights_path = Path(weights_path)
        self.confidence_threshold = confidence_threshold
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

        self.model = EWasteClassifier(
            num_categories=len(CATEGORY_LABELS),
            num_conditions=len(CONDITION_LABELS),
            num_semantic_classes=2,
            pretrained=False
        )
        # Never fall back to randomly initialised weights: an untrained network still
        # produces confident-looking predictions, which would silently drive valuations.
        if not self.weights_path.exists():
            raise FileNotFoundError(
                f"Model weights not found at '{self.weights_path}'. "
                "Train or copy the weights before starting AI assessment."
            )
        state = torch.load(str(self.weights_path), map_location=self.device)
        # Training checkpoints (e.g. the v2 candidate) wrap the weights with metadata
        if isinstance(state, dict) and "model_state_dict" in state:
            state = state["model_state_dict"]
        # strict=True: a checkpoint missing any head must fail instead of leaving it untrained.
        self.model.load_state_dict(state, strict=True)
        self.model.to(self.device)
        self.model.eval()

        self.transform = transforms.Compose([
            transforms.Resize((224, 224)),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
        ])

    def assess_single_image(self, image_path: str) -> Dict[str, Any]:
        """
        1. Perform OpenCV quality checks (darkness, blur, solid surface).
        2. Perform forward pass to compute semantic electronic probability.
        3. Determine 3-tier outcome (ACCEPTED, REVIEW_REQUIRED, REJECTED).
        4. If ACCEPTED or REVIEW_REQUIRED, evaluate category and condition.
        """
        # Step 1: Initial quality check
        initial_status, quality_msg, meta = evaluate_image_content_eligibility(image_path)
        if initial_status == "REJECTED":
            return {
                "image_path": str(image_path),
                "is_valid": False,
                "validation_outcome": "REJECTED",
                "error": quality_msg,
                "manual_review_required": True,
                "review_reason": f"Quality validation rejected: {quality_msg}",
                "metadata": meta
            }

        img = Image.open(image_path).convert("RGB")
        tensor = self.transform(img).unsqueeze(0).to(self.device)

        with torch.no_grad():
            cat_logits, cond_logits, semantic_logits = self.model(tensor)
            semantic_probs = F.softmax(semantic_logits, dim=1).cpu().numpy()[0]
            cat_probs = F.softmax(cat_logits, dim=1).cpu().numpy()[0]
            cond_probs = F.softmax(cond_logits, dim=1).cpu().numpy()[0]

        is_electronic_prob = float(semantic_probs[1])

        # Step 2: Calibrated semantic gating
        if is_electronic_prob < SEMANTIC_REVIEW_THRESHOLD:
            outcome = "REJECTED"
            msg = f"Non-electronic or unrelated content detected (probability {is_electronic_prob:.2f} < {SEMANTIC_REVIEW_THRESHOLD})"
        elif is_electronic_prob < SEMANTIC_ACCEPT_THRESHOLD:
            outcome = "REVIEW_REQUIRED"
            msg = f"Borderline electronic content (probability {is_electronic_prob:.2f}); manual review required"
        else:
            outcome = "ACCEPTED"
            msg = "Electronic device verified"

        pred_cat_idx = int(cat_probs.argmax())
        cat_conf = float(cat_probs[pred_cat_idx])
        pred_cat = CATEGORY_LABELS[pred_cat_idx]

        pred_cond_idx = int(cond_probs.argmax())
        cond_conf = float(cond_probs[pred_cond_idx])
        pred_cond = CONDITION_LABELS[pred_cond_idx]

        combined_conf = round((cat_conf + cond_conf) / 2.0, 4)
        manual_review = (outcome != "ACCEPTED") or (combined_conf < self.confidence_threshold)

        return {
            "image_path": str(image_path),
            "is_valid": (outcome != "REJECTED"),
            "validation_outcome": outcome,
            "validation_message": msg,
            "is_electronic_prob": round(is_electronic_prob, 4),
            "predicted_category": pred_cat,
            "category_confidence": round(cat_conf, 4),
            "visible_condition": pred_cond,
            "condition_confidence": round(cond_conf, 4),
            "combined_confidence": combined_conf,
            "manual_review_required": manual_review,
            "review_notes": msg if manual_review else "Electronic device and condition verified.",
            "metadata": meta
        }

    def assess_multi_angle_item(self, image_paths: List[str]) -> Dict[str, Any]:
        """
        Aggregates assessments across multiple views of the same physical item.
        Rejects immediately if any uploaded image is an unrelated distractor.
        """
        if not image_paths:
            return {
                "success": False,
                "error": "No images provided",
                "manual_review_required": True
            }

        results = [self.assess_single_image(p) for p in image_paths]
        rejected_results = [r for r in results if r.get("validation_outcome") == "REJECTED"]

        if rejected_results:
            rejection_reasons = [r.get("validation_message") or r.get("error") for r in rejected_results]
            return {
                "success": False,
                "error": "Submission rejected: One or more uploaded images contains non-electronic or invalid content",
                "validation_outcome": "REJECTED",
                "manual_review_required": True,
                "rejection_reasons": rejection_reasons,
                "individual_view_assessments": results
            }

        valid_results = [r for r in results if r.get("is_valid", False)]
        if not valid_results:
            return {
                "success": False,
                "error": "All uploaded images failed validation",
                "validation_outcome": "REJECTED",
                "manual_review_required": True,
                "individual_view_assessments": results
            }

        # Aggregate category & condition scores across valid images
        cat_votes = {}
        cond_votes = {}
        total_conf = 0.0

        for r in valid_results:
            cat = r["predicted_category"]
            cat_votes[cat] = cat_votes.get(cat, 0.0) + r["category_confidence"]

            cond = r["visible_condition"]
            cond_rank = {"good": 1, "mild": 2, "damaged": 3}
            cond_votes[cond] = cond_votes.get(cond, 0) + cond_rank[cond]

            total_conf += r["combined_confidence"]

        final_category = max(cat_votes, key=cat_votes.get)
        final_condition = max(cond_votes, key=cond_votes.get)
        avg_confidence = round(total_conf / len(valid_results), 4)

        any_review = any(r["manual_review_required"] for r in valid_results)
        manual_review = (avg_confidence < self.confidence_threshold) or any_review

        return {
            "success": True,
            "validation_outcome": "REVIEW_REQUIRED" if manual_review else "ACCEPTED",
            "predicted_category": final_category,
            "visible_condition": final_condition,
            "confidence_score": avg_confidence,
            "manual_review_required": manual_review,
            "total_views_analyzed": len(valid_results),
            "individual_view_assessments": results
        }
