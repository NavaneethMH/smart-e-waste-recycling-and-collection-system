"""
Dataset validation and preprocessing utilities for Smart E-Waste Recycling and Collection System.
Follows guidelines in Smart_E_Waste_Recycling_System_AI_ML_Technical_Document.md.
"""

import os
import csv
import cv2
import numpy as np
from pathlib import Path
from typing import Dict, Tuple, List, Optional

SUPPORTED_CATEGORIES = ["phones", "computers", "tvs", "cables", "appliances"]
SUPPORTED_CONDITIONS = ["good", "mild", "damaged"]

MIN_WIDTH = 128
MIN_HEIGHT = 128
MAX_FILE_SIZE_MB = 10
BLUR_LAPLACIAN_THRESHOLD = 50.0  # Images with variance below this are flagged as blurry
DARK_BRIGHTNESS_THRESHOLD = 30.0  # Average intensity below this is flagged as too dark


def validate_image_file(image_path: str) -> Tuple[bool, str, Dict[str, any]]:
    """
    Validate that an image file exists, can be decoded by OpenCV,
    and passes basic size, blur, and lighting sanity checks.
    """
    path = Path(image_path)
    if not path.exists():
        return False, "File does not exist", {}

    file_size_mb = path.stat().st_size / (1024 * 1024)
    if file_size_mb > MAX_FILE_SIZE_MB:
        return False, f"File size ({file_size_mb:.2f} MB) exceeds maximum allowed ({MAX_FILE_SIZE_MB} MB)", {}

    img = cv2.imread(str(path))
    if img is None:
        return False, "Unable to decode image (corrupt or unsupported format)", {}

    h, w, c = img.shape
    if w < MIN_WIDTH or h < MIN_HEIGHT:
        return False, f"Image resolution ({w}x{h}) is below minimum requirement ({MIN_WIDTH}x{MIN_HEIGHT})", {}

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    laplacian_var = cv2.Laplacian(gray, cv2.CV_64F).var()
    mean_brightness = np.mean(gray)

    is_blurry = laplacian_var < BLUR_LAPLACIAN_THRESHOLD
    is_too_dark = mean_brightness < DARK_BRIGHTNESS_THRESHOLD

    metadata = {
        "width": w,
        "height": h,
        "channels": c,
        "file_size_mb": round(file_size_mb, 3),
        "laplacian_var": round(float(laplacian_var), 2),
        "mean_brightness": round(float(mean_brightness), 2),
        "is_blurry": is_blurry,
        "is_too_dark": is_too_dark
    }

    if is_too_dark:
        return False, f"Image is excessively dark (brightness: {metadata['mean_brightness']})", metadata

    return True, "Valid", metadata


def preprocess_image(
    image_input: any,
    target_size: Tuple[int, int] = (224, 224),
    normalize_imagenet: bool = True
) -> np.ndarray:
    """
    Preprocess image with OpenCV: resize to target (224x224), convert BGR to RGB,
    and optionally normalize with ImageNet mean and std.
    """
    if isinstance(image_input, (str, Path)):
        img = cv2.imread(str(image_input))
        if img is None:
            raise ValueError(f"Could not read image from {image_input}")
    else:
        img = image_input

    # Convert BGR (OpenCV standard) to RGB
    img_rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    resized = cv2.resize(img_rgb, target_size, interpolation=cv2.INTER_AREA)

    img_float = resized.astype(np.float32) / 255.0

    if normalize_imagenet:
        mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
        std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
        img_float = (img_float - mean) / std

    return img_float


def verify_dataset_structure(base_dir: str) -> Dict[str, any]:
    """
    Verify the dataset folder structure conforms to train/val/test
    and all 5 categories.
    """
    base = Path(base_dir)
    splits = ["train", "val", "test"]
    report = {"splits": {}, "total_images": 0, "errors": []}

    for split in splits:
        split_dir = base / split
        report["splits"][split] = {}
        if not split_dir.exists():
            report["errors"].append(f"Missing split directory: {split_dir}")
            continue

        for cat in SUPPORTED_CATEGORIES:
            cat_dir = split_dir / cat
            if not cat_dir.exists():
                report["errors"].append(f"Missing category directory: {cat_dir}")
                report["splits"][split][cat] = 0
            else:
                imgs = [p for p in cat_dir.glob("*") if p.suffix.lower() in [".jpg", ".jpeg", ".png"]]
                report["splits"][split][cat] = len(imgs)
                report["total_images"] += len(imgs)

    return report
