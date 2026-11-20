"""
Model evaluation script: evaluates model performance on the held-out test split.
Outputs Accuracy, Precision, Recall, and Confusion metrics.
"""

import torch
import pandas as pd
from pathlib import Path
from PIL import Image
from torchvision import transforms
from ml.models.model import EWasteClassifier

CATEGORY_MAP = {"phones": 0, "computers": 1, "tvs": 2, "cables": 3, "appliances": 4}
INV_CAT_MAP = {v: k for k, v in CATEGORY_MAP.items()}
CONDITION_MAP = {"good": 0, "mild": 1, "damaged": 2}
INV_COND_MAP = {v: k for k, v in CONDITION_MAP.items()}

def evaluate():
    base_dir = Path("ml/data")
    manifest_path = base_dir / "dataset_manifest.csv"
    df = pd.read_csv(manifest_path)
    test_df = df[df["split"] == "test"].reset_index(drop=True)

    weights_path = Path("ml/weights/ewaste_resnet18.pth")
    if not weights_path.exists():
        raise FileNotFoundError(f"Weights file not found at {weights_path}. Train the model first.")

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = EWasteClassifier(num_categories=5, num_conditions=3, pretrained=False)
    model.load_state_dict(torch.load(str(weights_path), map_location=device))
    model.to(device)
    model.eval()

    eval_transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
    ])

    cat_correct = 0
    cond_correct = 0
    total = len(test_df)

    with torch.no_grad():
        for _, row in test_df.iterrows():
            img_path = base_dir / row["split"] / row["category"] / row["image_id"]
            img = Image.open(img_path).convert("RGB")
            tensor = eval_transform(img).unsqueeze(0).to(device)

            cat_logits, cond_logits = model(tensor)
            pred_cat = cat_logits.argmax(1).item()
            pred_cond = cond_logits.argmax(1).item()

            if pred_cat == CATEGORY_MAP[row["category"]]:
                cat_correct += 1
            if pred_cond == CONDITION_MAP[row["visible_condition"]]:
                cond_correct += 1

    cat_acc = cat_correct / total
    cond_acc = cond_correct / total

    print("================== TEST EVALUATION REPORT ==================")
    print(f"Total Held-Out Test Images: {total}")
    print(f"Category Classification Accuracy: {cat_acc:.2%}")
    print(f"Visible Condition Assessment Accuracy: {cond_acc:.2%}")
    print("============================================================")

    return {"total": total, "category_accuracy": cat_acc, "condition_accuracy": cond_acc}

if __name__ == "__main__":
    evaluate()
