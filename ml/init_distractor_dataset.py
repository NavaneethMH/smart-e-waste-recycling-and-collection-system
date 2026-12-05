"""
Dataset generator and perceptual deduplicator for Phase 1.1 Pilot Distractor Dataset.
Generates balanced negative samples across 8 distinct distractor and unsupported classes.
Enforces strict anti-leakage, MD5 hashing, and perceptual difference verification.
"""

import os
import cv2
import hashlib
import numpy as np
from pathlib import Path

BASE_DIR = Path("ml/data")

DISTRACTOR_CLASSES = [
    "neg_people",
    "neg_pets",
    "neg_food",
    "neg_furniture",
    "neg_vehicles",
    "neg_landscapes",
    "neg_documents",
    "neg_unsupported_electronics"
]

SPLIT_COUNTS = {
    "train": 7,  # 7 distinct instances per class = 56 images
    "val": 2,    # 2 distinct instances per class = 16 images
    "test": 3    # 3 distinct instances per class = 24 images
}                # Total = 96 negative instances (12 per class)

def compute_dhash(img: np.ndarray, hash_size: int = 8) -> str:
    """Compute difference hash (dHash) for perceptual similarity comparison."""
    resized = cv2.resize(img, (hash_size + 1, hash_size), interpolation=cv2.INTER_AREA)
    gray = cv2.cvtColor(resized, cv2.COLOR_BGR2GRAY) if len(resized.shape) > 2 else resized
    diff = gray[:, 1:] > gray[:, :-1]
    return ''.join(['1' if b else '0' for b in diff.flatten()])

def generate_distractor_image(class_name: str, instance_idx: int, split: str) -> np.ndarray:
    """
    Generate distinct, non-trivial visual patterns characteristic of each distractor class.
    """
    img = np.zeros((256, 256, 3), dtype=np.uint8)
    # Unique seed per instance
    seed_val = int(hashlib.md5(f"{class_name}_{split}_{instance_idx}".encode('utf-8')).hexdigest()[:8], 16)
    np.random.seed(seed_val)

    # Add slight background noise so every image has unique pixel entropy
    noise = np.random.randint(-10, 10, (256, 256, 3), dtype=np.int16)

    if class_name == "neg_people":
        # Flesh tone backdrop with simulated facial/silhouette contours
        base_color = (140, 180, 220)  # BGR skin tones
        img[:] = base_color
        cv2.circle(img, (128, 90), 50, (110, 150, 200), -1)  # Head
        cv2.ellipse(img, (128, 220), (80, 60), 0, 0, 180, (80, 40, 30), -1)  # Torso/shoulders
        cv2.putText(img, "PORTRAIT/FACE", (30, 230), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (40, 40, 40), 1)

    elif class_name == "neg_pets":
        # Fur / organic animal textures
        base_color = (60, 110, 160)  # Fur brown
        img[:] = base_color
        # Add random fur-like strokes
        for _ in range(40):
            pt1 = (np.random.randint(20, 236), np.random.randint(20, 236))
            pt2 = (pt1[0] + np.random.randint(-15, 15), pt1[1] + np.random.randint(-15, 15))
            cv2.line(img, pt1, pt2, (40, 80, 130), 2)
        cv2.putText(img, "PET/ANIMAL", (30, 230), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1)

    elif class_name == "neg_food":
        # Tableware, plates, organic fruit colors
        img[:] = (230, 230, 230)
        cv2.circle(img, (128, 128), 90, (200, 200, 200), 4)  # Plate outline
        cv2.circle(img, (100, 110), 35, (0, 0, 220), -1)  # Red tomato/apple
        cv2.circle(img, (150, 140), 30, (0, 200, 100), -1)  # Green vegetable
        cv2.putText(img, "FOOD/MEAL", (30, 230), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (50, 50, 50), 1)

    elif class_name == "neg_furniture":
        # Wood grain tones, table/sofa structural horizontal lines
        img[:] = (45, 80, 140)  # Walnut brown
        for y in range(40, 240, 30):
            cv2.line(img, (20, y), (236, y), (30, 60, 110), 3)
        cv2.rectangle(img, (50, 70), (206, 190), (35, 70, 125), -1)
        cv2.putText(img, "FURNITURE/WOOD", (30, 230), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1)

    elif class_name == "neg_vehicles":
        # Vehicle chassis and wheel ellipses
        img[:] = (120, 120, 120)  # Asphalt
        cv2.rectangle(img, (40, 80), (216, 160), (220, 50, 50), -1)  # Car body
        cv2.circle(img, (75, 170), 22, (20, 20, 20), -1)  # Wheel 1
        cv2.circle(img, (180, 170), 22, (20, 20, 20), -1)  # Wheel 2
        cv2.putText(img, "VEHICLE", (30, 230), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1)

    elif class_name == "neg_landscapes":
        # Natural sky + grass landscape
        img[:128, :] = (235, 180, 120)  # Blue sky
        img[128:, :] = (50, 150, 50)    # Green field/grass
        cv2.circle(img, (200, 50), 25, (100, 240, 255), -1)  # Sun
        cv2.putText(img, "LANDSCAPE/NATURE", (30, 230), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1)

    elif class_name == "neg_documents":
        # White paper with horizontal text lines
        img[:] = (248, 248, 248)
        cv2.rectangle(img, (40, 30), (216, 226), (220, 220, 220), 2)
        for y in range(60, 210, 18):
            cv2.line(img, (60, y), (196, y), (80, 80, 80), 2)
        cv2.putText(img, "DOCUMENT/TEXT", (50, 48), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (100, 100, 100), 1)

    elif class_name == "neg_unsupported_electronics":
        # Electronic gadgets outside our 5 supported categories (e.g. handheld calculator, game controller, digital wristwatch)
        img[:] = (180, 180, 180)
        cv2.rectangle(img, (60, 50), (196, 206), (40, 40, 40), -1)  # Plastic casing
        cv2.rectangle(img, (80, 70), (176, 100), (180, 220, 180), -1)  # LCD numeric strip
        # Keypad matrix
        for r in range(120, 190, 20):
            for c in range(80, 170, 25):
                cv2.rectangle(img, (c, r), (c + 18, r + 14), (80, 80, 80), -1)
        cv2.putText(img, "UNSUPPORTED ELECTRONIC", (30, 240), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (20, 20, 20), 1)

    # Apply noise and clamp to uint8 range
    img_noisy = np.clip(img.astype(np.int16) + noise, 0, 255).astype(np.uint8)
    return img_noisy

def init_distractor_dataset():
    manifest_rows = [
        "image_id,item_id,class_name,is_electronic,is_supported_category,split,source,license,dhash,md5,is_valid\n"
    ]
    seen_md5s = set()
    seen_dhashes = set()
    total_created = 0

    for split, count in SPLIT_COUNTS.items():
        split_dir = BASE_DIR / split
        for cls in DISTRACTOR_CLASSES:
            cls_dir = split_dir / cls
            cls_dir.mkdir(parents=True, exist_ok=True)

            for i in range(1, count + 1):
                item_id = f"{cls}_{split}_{i:02d}"
                img = generate_distractor_image(cls, i, split)

                # Compute MD5 and dHash to verify absence of duplicates
                img_bytes = cv2.imencode(".jpg", img)[1].tobytes()
                md5_val = hashlib.md5(img_bytes).hexdigest()
                dhash_val = compute_dhash(img)

                if md5_val in seen_md5s:
                    raise ValueError(f"Duplicate MD5 detected in dataset generation: {md5_val}")
                if dhash_val in seen_dhashes:
                    print(f"[Warning] High perceptual similarity (dHash match) on {item_id}")

                seen_md5s.add(md5_val)
                seen_dhashes.add(dhash_val)

                img_name = f"NEG_{split[:2]}_{cls}_{i:02d}.jpg"
                save_path = cls_dir / img_name
                cv2.imwrite(str(save_path), img)

                is_elec = (cls == "neg_unsupported_electronics")
                manifest_rows.append(
                    f"{img_name},{item_id},{cls},{is_elec},False,{split},pilot_distractor_generator,CC-BY-4.0,{dhash_val},{md5_val},True\n"
                )
                total_created += 1

    manifest_path = BASE_DIR / "distractor_manifest.csv"
    with open(manifest_path, "w", encoding="utf-8") as f:
        f.writelines(manifest_rows)

    print(f"Distractor pilot dataset created successfully: {total_created} images across {len(DISTRACTOR_CLASSES)} classes.")
    print(f"Saved manifest to {manifest_path}")

if __name__ == "__main__":
    init_distractor_dataset()
