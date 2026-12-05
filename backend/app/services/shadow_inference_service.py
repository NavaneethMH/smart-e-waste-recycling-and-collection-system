"""
Stage 6: Restricted Shadow-Mode Inference Service.

Loads the Stage 5 candidate checkpoint independently of the production model,
runs inference on eligible submissions using Stage 5 preprocessing and class
mappings, and logs predictions separately to JSONL.

STRICT SAFEGUARDS:
- Never modifies or replaces production model outputs.
- Condition head is excluded (no condition predictions logged or used).
- Failures are caught and logged without interrupting normal submissions.
- Safely disableable via settings.SHADOW_MODEL_ENABLED.
"""

import json
import logging
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import torch
import torch.nn.functional as F
from PIL import Image
from torchvision import transforms

from backend.app.core.config import settings
from ml.models.model import EWasteClassifier

logger = logging.getLogger(__name__)

CATEGORY_LABELS = ["phones", "computers", "tvs", "cables", "appliances"]
SEMANTIC_LABELS = ["non_electronic", "electronic"]


class ShadowInferenceService:
    """Isolated shadow-mode inference runner for the Stage 5 candidate model."""

    def __init__(
        self,
        weights_path: Optional[str] = None,
        model_version: Optional[str] = None,
        log_path: Optional[str] = None,
    ):
        self.weights_path = Path(weights_path or settings.SHADOW_MODEL_WEIGHTS_PATH)
        self.model_version = model_version or settings.SHADOW_MODEL_VERSION
        self.log_path = Path(log_path or settings.SHADOW_LOG_PATH)
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.model: Optional[EWasteClassifier] = None
        self.load_error: Optional[str] = None
        self._load_lock = threading.Lock()
        self._log_lock = threading.Lock()
        self.max_log_bytes = 5 * 1024 * 1024  # 5 MB bounded rotation

        self.transform = transforms.Compose([
            transforms.Resize((224, 224)),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
        ])

    def _ensure_loaded(self) -> bool:
        if self.model is not None:
            return True
        with self._load_lock:
            if self.model is not None:
                return True
            if not self.weights_path.exists():
                self.load_error = f"Candidate checkpoint not found: {self.weights_path}"
                return False
            try:
                model = EWasteClassifier(
                    num_categories=len(CATEGORY_LABELS),
                    num_conditions=3,
                    num_semantic_classes=len(SEMANTIC_LABELS),
                    pretrained=False,
                )
                ckpt = torch.load(str(self.weights_path), map_location=self.device, weights_only=False)
                state_dict = ckpt["model_state_dict"] if isinstance(ckpt, dict) and "model_state_dict" in ckpt else ckpt
                model.load_state_dict(state_dict, strict=True)
                model.to(self.device)
                model.eval()
                self.model = model
                self.load_error = None
                return True
            except Exception as exc:
                self.load_error = str(exc)
                logger.warning("Shadow model load failed: %s", exc)
                return False

    def _write_log(self, record: Dict[str, Any]) -> None:
        with self._log_lock:
            self.log_path.parent.mkdir(parents=True, exist_ok=True)
            if self.log_path.exists() and self.log_path.stat().st_size >= self.max_log_bytes:
                rotated = self.log_path.with_suffix(self.log_path.suffix + ".1")
                self.log_path.replace(rotated)
            with open(self.log_path, "a", encoding="utf-8") as f:
                f.write(json.dumps(record) + "\n")

    def run_shadow_inference(self, item_id: Optional[int], image_paths: List[str]) -> Dict[str, Any]:
        """Run shadow inference on eligible images without affecting production flow."""
        if not settings.SHADOW_MODEL_ENABLED:
            return {"status": "DISABLED", "model_version": self.model_version}

        record: Dict[str, Any] = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "item_id": item_id,
            "model_version": self.model_version,
            "checkpoint_path": str(self.weights_path),
            "status": "ERROR",
            "semantic_prediction": None,
            "semantic_confidence": None,
            "category_prediction": None,
            "category_confidence": None,
            "error": None,
        }

        try:
            if not image_paths:
                raise ValueError("No image paths provided for shadow inference.")
            if not self._ensure_loaded():
                raise RuntimeError(self.load_error or "Shadow model failed to load.")

            sem_probs_sum = None
            cat_probs_sum = None
            count = 0

            with torch.no_grad():
                for path in image_paths:
                    img = Image.open(path).convert("RGB")
                    tensor = self.transform(img).unsqueeze(0).to(self.device)
                    cat_logits, _cond_logits, sem_logits = self.model(tensor)
                    s_prob = F.softmax(sem_logits, dim=1).cpu().numpy()[0]
                    c_prob = F.softmax(cat_logits, dim=1).cpu().numpy()[0]
                    sem_probs_sum = s_prob if sem_probs_sum is None else (sem_probs_sum + s_prob)
                    cat_probs_sum = c_prob if cat_probs_sum is None else (cat_probs_sum + c_prob)
                    count += 1

            sem_avg = sem_probs_sum / count
            cat_avg = cat_probs_sum / count
            sem_idx = int(sem_avg.argmax())
            cat_idx = int(cat_avg.argmax())

            record.update({
                "status": "SUCCESS",
                "semantic_prediction": SEMANTIC_LABELS[sem_idx],
                "semantic_confidence": round(float(sem_avg[sem_idx]), 4),
                "category_prediction": CATEGORY_LABELS[cat_idx],
                "category_confidence": round(float(cat_avg[cat_idx]), 4),
            })
        except Exception as exc:
            record["error"] = str(exc)
            logger.warning("Shadow inference failed for item_id=%s: %s", item_id, exc)

        try:
            self._write_log(record)
        except Exception as log_exc:
            logger.warning("Failed to write shadow inference log: %s", log_exc)

        return record


shadow_inference_service = ShadowInferenceService()
