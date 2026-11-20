"""
Model training script for Smart E-Waste classification and visible condition assessment.
"""

import os
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader
from torchvision import transforms
from PIL import Image
import pandas as pd
from pathlib import Path
from ml.models.model import EWasteClassifier

CATEGORY_MAP = {"phones": 0, "computers": 1, "tvs": 2, "cables": 3, "appliances": 4}
CONDITION_MAP = {"good": 0, "mild": 1, "damaged": 2}

class EWasteDataset(Dataset):
    def __init__(self, manifest_df: pd.DataFrame, base_dir: Path, transform=None):
        self.df = manifest_df.reset_index(drop=True)
        self.base_dir = base_dir
        self.transform = transform

    def __len__(self):
        return len(self.df)

    def __getitem__(self, idx):
        row = self.df.iloc[idx]
        img_path = self.base_dir / row["split"] / row["category"] / row["image_id"]
        image = Image.open(img_path).convert("RGB")

        if self.transform:
            image = self.transform(image)

        cat_label = CATEGORY_MAP[row["category"]]
        cond_label = CONDITION_MAP[row["visible_condition"]]

        return image, torch.tensor(cat_label, dtype=torch.long), torch.tensor(cond_label, dtype=torch.long)

def train_model(epochs: int = 5, batch_size: int = 8, lr: float = 0.001):
    base_dir = Path("ml/data")
    manifest_path = base_dir / "dataset_manifest.csv"
    df = pd.read_csv(manifest_path)

    train_df = df[df["split"] == "train"]
    val_df = df[df["split"] == "val"]

    train_transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.RandomHorizontalFlip(),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
    ])

    val_transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
    ])

    train_dataset = EWasteDataset(train_df, base_dir, transform=train_transform)
    val_dataset = EWasteDataset(val_df, base_dir, transform=val_transform)

    train_loader = DataLoader(train_dataset, batch_size=batch_size, shuffle=True)
    val_loader = DataLoader(val_dataset, batch_size=batch_size, shuffle=False)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = EWasteClassifier(num_categories=5, num_conditions=3, pretrained=False).to(device)

    criterion_cat = nn.CrossEntropyLoss()
    criterion_cond = nn.CrossEntropyLoss()
    optimizer = optim.Adam(model.parameters(), lr=lr)

    print(f"Training on device: {device}")
    for epoch in range(1, epochs + 1):
        model.train()
        running_loss = 0.0
        for images, cats, conds in train_loader:
            images, cats, conds = images.to(device), cats.to(device), conds.to(device)
            optimizer.zero_grad()
            cat_preds, cond_preds = model(images)
            loss = criterion_cat(cat_preds, cats) + criterion_cond(cond_preds, conds)
            loss.backward()
            optimizer.step()
            running_loss += loss.item() * images.size(0)

        epoch_loss = running_loss / len(train_dataset)

        # Validation
        model.eval()
        val_cat_correct = 0
        with torch.no_grad():
            for images, cats, conds in val_loader:
                images, cats = images.to(device), cats.to(device)
                cat_preds, _ = model(images)
                val_cat_correct += (cat_preds.argmax(1) == cats).sum().item()

        val_acc = val_cat_correct / len(val_dataset)
        print(f"Epoch {epoch}/{epochs} - Loss: {epoch_loss:.4f} - Val Category Acc: {val_acc:.2%}")

    weights_dir = Path("ml/weights")
    weights_dir.mkdir(parents=True, exist_ok=True)
    save_path = weights_dir / "ewaste_resnet18.pth"
    torch.save(model.state_dict(), str(save_path))
    print(f"Model saved successfully to {save_path}")

if __name__ == "__main__":
    train_model(epochs=3)
