"""
Stage 6: Automated tests for Restricted Shadow-Mode Inference Service.
Verifies independent candidate loading & reuse, preprocessing/inference,
separate JSONL logging, log-write failure isolation, inference failure isolation,
safe disable/rollback behavior, and concurrent submission safety.
"""

import concurrent.futures
import json
import tempfile
from pathlib import Path
from PIL import Image

from backend.app.core.config import settings
from backend.app.services.shadow_inference_service import (
    CATEGORY_LABELS,
    SEMANTIC_LABELS,
    ShadowInferenceService,
)


def test_shadow_mode_checkpoint_loading_and_reuse():
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        img_path = tmp / "sample.jpg"
        Image.new("RGB", (256, 256), color=(100, 140, 180)).save(img_path)
        log_path = tmp / "shadow.jsonl"

        orig_enabled = settings.SHADOW_MODEL_ENABLED
        settings.SHADOW_MODEL_ENABLED = True
        try:
            svc = ShadowInferenceService(log_path=str(log_path))
            res1 = svc.run_shadow_inference(item_id=999, image_paths=[str(img_path)])
            first_model_ref = svc.model
            res2 = svc.run_shadow_inference(item_id=1000, image_paths=[str(img_path)])

            assert res1["status"] == "SUCCESS"
            assert res2["status"] == "SUCCESS"
            assert svc.model is first_model_ref  # Model loaded once and reused
            assert res1["semantic_prediction"] in SEMANTIC_LABELS
            assert res1["category_prediction"] in CATEGORY_LABELS
            assert "condition" not in res1
            assert log_path.exists()

            lines = log_path.read_text(encoding="utf-8").strip().splitlines()
            assert len(lines) == 2
            logged = json.loads(lines[0])
            assert logged["item_id"] == 999
            assert logged["status"] == "SUCCESS"
        finally:
            settings.SHADOW_MODEL_ENABLED = orig_enabled


def test_shadow_mode_failure_does_not_raise():
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        log_path = tmp / "shadow_err.jsonl"

        orig_enabled = settings.SHADOW_MODEL_ENABLED
        settings.SHADOW_MODEL_ENABLED = True
        try:
            svc = ShadowInferenceService(
                weights_path=str(tmp / "nonexistent.pt"),
                log_path=str(log_path),
            )
            res = svc.run_shadow_inference(item_id=1001, image_paths=[str(tmp / "missing.jpg")])
            assert res["status"] == "ERROR"
            assert res["error"] is not None
            assert log_path.exists()
        finally:
            settings.SHADOW_MODEL_ENABLED = orig_enabled


def test_shadow_mode_log_write_failure_isolation():
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        img_path = tmp / "sample.jpg"
        Image.new("RGB", (256, 256), color=(100, 140, 180)).save(img_path)
        # Point log_path to a directory path to force an IsADirectoryError/PermissionError on open()
        bad_log_path = tmp

        orig_enabled = settings.SHADOW_MODEL_ENABLED
        settings.SHADOW_MODEL_ENABLED = True
        try:
            svc = ShadowInferenceService(log_path=str(bad_log_path))
            res = svc.run_shadow_inference(item_id=1003, image_paths=[str(img_path)])
            assert res["status"] == "SUCCESS"
        finally:
            settings.SHADOW_MODEL_ENABLED = orig_enabled


def test_shadow_mode_disabled_rollback():
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        log_path = tmp / "shadow_disabled.jsonl"

        orig_enabled = settings.SHADOW_MODEL_ENABLED
        settings.SHADOW_MODEL_ENABLED = False
        try:
            svc = ShadowInferenceService(log_path=str(log_path))
            res = svc.run_shadow_inference(item_id=1002, image_paths=[])
            assert res["status"] == "DISABLED"
            assert svc.model is None
            assert not log_path.exists()
        finally:
            settings.SHADOW_MODEL_ENABLED = orig_enabled


def test_shadow_mode_concurrent_submissions():
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        img_path = tmp / "sample.jpg"
        Image.new("RGB", (256, 256), color=(90, 120, 160)).save(img_path)
        log_path = tmp / "shadow_concurrent.jsonl"

        orig_enabled = settings.SHADOW_MODEL_ENABLED
        settings.SHADOW_MODEL_ENABLED = True
        try:
            svc = ShadowInferenceService(log_path=str(log_path))
            item_ids = [2001, 2002, 2003, 2004]
            with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
                results = list(
                    pool.map(lambda iid: svc.run_shadow_inference(item_id=iid, image_paths=[str(img_path)]), item_ids)
                )

            assert all(r["status"] == "SUCCESS" for r in results)
            assert [r["item_id"] for r in results] == item_ids
            lines = log_path.read_text(encoding="utf-8").strip().splitlines()
            assert len(lines) == 4
            logged_ids = sorted(json.loads(line)["item_id"] for line in lines)
            assert logged_ids == item_ids
        finally:
            settings.SHADOW_MODEL_ENABLED = orig_enabled
