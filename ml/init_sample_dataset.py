import os
import cv2
import numpy as np
from pathlib import Path

# Create synthetic sample dataset for prototype initialization and pipeline verification
CATEGORIES = ["phones", "computers", "tvs", "cables", "appliances"]
CONDITIONS = ["good", "mild", "damaged"]
SPLITS = ["train", "val", "test"]

BASE_DIR = Path("ml/data")

def create_sample_image(category: str, condition: str, angle: str, filepath: Path):
    filepath.parent.mkdir(parents=True, exist_ok=True)
    img = np.zeros((256, 256, 3), dtype=np.uint8)
    
    # Category color palette
    colors = {
        "phones": (180, 105, 255),
        "computers": (255, 191, 0),
        "tvs": (0, 165, 255),
        "cables": (50, 205, 50),
        "appliances": (147, 20, 255)
    }
    color = colors.get(category, (200, 200, 200))
    cv2.rectangle(img, (20, 20), (236, 236), color, -1)
    
    # Simulate damage marking if mild or damaged
    if condition == "mild":
        cv2.line(img, (50, 50), (120, 120), (0, 0, 0), 2)
    elif condition == "damaged":
        cv2.line(img, (30, 30), (220, 220), (0, 0, 255), 4)
        cv2.line(img, (220, 30), (30, 220), (0, 0, 255), 4)
        
    # Annotate with text for test traceability
    cv2.putText(img, category, (30, 130), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
    cv2.putText(img, condition, (30, 160), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 1)
    cv2.putText(img, angle, (30, 190), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (220, 220, 220), 1)
    
    cv2.imwrite(str(filepath), img)

def init_dataset():
    manifest_rows = [
        "image_id,item_id,category,visible_condition,split,angle,source,license,resolution_w,resolution_h,is_valid\n"
    ]
    img_counter = 1
    
    for split in SPLITS:
        # 4 items per category for train, 2 for val, 2 for test
        items_count = 4 if split == "train" else 2
        for cat in CATEGORIES:
            for item_idx in range(1, items_count + 1):
                item_id = f"{cat[:3]}_{split}_{item_idx:02d}"
                cond = CONDITIONS[(item_idx - 1) % len(CONDITIONS)]
                # Multi-angle views per item (front, rear)
                for angle in ["front", "rear"]:
                    img_name = f"IMG_{img_counter:05d}.jpg"
                    img_path = BASE_DIR / split / cat / img_name
                    create_sample_image(cat, cond, angle, img_path)
                    manifest_rows.append(
                        f"{img_name},{item_id},{cat},{cond},{split},{angle},synthetic_test_suite,CC-BY-4.0,256,256,True\n"
                    )
                    img_counter += 1

    manifest_path = BASE_DIR / "dataset_manifest.csv"
    with open(manifest_path, "w", encoding="utf-8") as f:
        f.writelines(manifest_rows)
        
    print(f"Dataset initialized with {img_counter - 1} sample images across {len(CATEGORIES)} categories.")

if __name__ == "__main__":
    init_dataset()
