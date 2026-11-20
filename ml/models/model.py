"""
PyTorch Multi-Head Classification Model for E-Waste:
Predicts:
1. Category (phones, computers, tvs, cables, appliances)
2. Visible Condition (good, mild, damaged)
Using lightweight ResNet18 backbone.
"""

import torch
import torch.nn as nn
from torchvision import models

class EWasteClassifier(nn.Module):
    def __init__(self, num_categories: int = 5, num_conditions: int = 3, pretrained: bool = False):
        super(EWasteClassifier, self).__init__()
        # Use resnet18 backbone
        weights = models.ResNet18_Weights.DEFAULT if pretrained else None
        self.backbone = models.resnet18(weights=weights)
        
        in_features = self.backbone.fc.in_features
        # Replace original fc layer with identity
        self.backbone.fc = nn.Identity()

        # Shared feature projection
        self.feature_layer = nn.Sequential(
            nn.Linear(in_features, 256),
            nn.ReLU(),
            nn.Dropout(0.2)
        )

        # Head 1: Category classification
        self.category_head = nn.Linear(256, num_categories)

        # Head 2: Visible-condition assessment
        self.condition_head = nn.Linear(256, num_conditions)

    def forward(self, x: torch.Tensor):
        features = self.backbone(x)
        feat = self.feature_layer(features)
        
        cat_logits = self.category_head(feat)
        cond_logits = self.condition_head(feat)
        
        return cat_logits, cond_logits
