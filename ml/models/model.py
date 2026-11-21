"""
PyTorch Multi-Head Classification Model for E-Waste with Semantic Gating:
Predicts:
1. Semantic Validity Head: Is the item an electronic device? (binary: [non_electronic, electronic])
2. Category Head: Which e-waste class? (phones, computers, tvs, cables, appliances)
3. Condition Head: Visible physical condition? (good, mild, damaged)

Uses a shared lightweight ResNet18 backbone.
"""

import torch
import torch.nn as nn
from torchvision import models

class EWasteClassifier(nn.Module):
    def __init__(
        self,
        num_categories: int = 5,
        num_conditions: int = 3,
        num_semantic_classes: int = 2,
        pretrained: bool = False
    ):
        super(EWasteClassifier, self).__init__()
        weights = models.ResNet18_Weights.DEFAULT if pretrained else None
        self.backbone = models.resnet18(weights=weights)
        
        in_features = self.backbone.fc.in_features
        self.backbone.fc = nn.Identity()

        # Shared feature projection
        self.feature_layer = nn.Sequential(
            nn.Linear(in_features, 256),
            nn.ReLU(),
            nn.Dropout(0.2)
        )

        # Head 0: Dedicated Semantic Electronic Validation Head (binary: 0=non-electronic, 1=electronic)
        self.semantic_head = nn.Sequential(
            nn.Linear(in_features, 64),
            nn.ReLU(),
            nn.Dropout(0.1),
            nn.Linear(64, num_semantic_classes)
        )

        # Head 1: E-Waste Category Classification (phones, computers, tvs, cables, appliances)
        self.category_head = nn.Linear(256, num_categories)

        # Head 2: Visible-Condition Assessment (good, mild, damaged)
        self.condition_head = nn.Linear(256, num_conditions)

    def forward(self, x: torch.Tensor, return_semantic_only: bool = False):
        features = self.backbone(x)
        semantic_logits = self.semantic_head(features)
        
        if return_semantic_only:
            return semantic_logits

        feat = self.feature_layer(features)
        cat_logits = self.category_head(feat)
        cond_logits = self.condition_head(feat)
        
        return cat_logits, cond_logits, semantic_logits
