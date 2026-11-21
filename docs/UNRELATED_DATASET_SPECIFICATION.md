# Unrelated and Non-Electronic Image Dataset Specification & Calibration Protocol

> **Roadmap Phase:** Phase 1 (Dataset Collection, Preparation & Validation Protocol)  
> **Status:** Standardized Protocol for Out-of-Distribution / Non-EWaste Filtering  
> **Reference:** Master Build Prompt Section 7 (Image Validation and AI Assessment)

---

## 1. Objective

Customer submissions in an open marketplace frequently contain out-of-distribution (OOD) or non-e-waste images (e.g. photos of people, pets, furniture, vehicles, documents, landscape, food, or arbitrary non-electronic items). 

The goal of this protocol is to establish a deterministic 3-tier image validation outcome:
- **`ACCEPTED`**: Image is a valid, readable photograph depicting a supported electronic item with adequate brightness, clarity, and electronic visual features.
- **`REVIEW_REQUIRED`**: Image passes file sanity checks but exhibits marginal quality (e.g., borderline blur/lighting, ambiguous composition, or low electronic confidence score between 0.40 and 0.70).
- **`REJECTED`**: Image is corrupt, exceeds size/dimension constraints, is completely black/blurry, or depicts non-electronic unrelated subjects.

---

## 2. Unrelated Content Benchmark Classes

To calibrate false acceptance rates (FAR) and false rejection rates (FRR), the validation benchmark includes standard non-electronic distractor categories:

| Class ID | Distractor Category | Description | Target Action |
|---|---|---|---|
| `unrelated_people` | Human faces / selfies | Photos of users or hands obstructing the item entirely | `REJECTED` |
| `unrelated_pets` | Animals / pets | Dogs, cats, domestic animals | `REJECTED` |
| `unrelated_furniture` | Chairs, desks, beds | Household wooden/fabric furniture | `REJECTED` |
| `unrelated_vehicles` | Cars, bicycles, bikes | Automotive objects | `REJECTED` |
| `unrelated_food` | Meals, fruit, beverages | Organic consumable items | `REJECTED` |
| `unrelated_nature` | Trees, skies, landscapes | Outdoor scenery | `REJECTED` |
| `unrelated_documents` | Plain text sheets, receipts | Non-hardware paperwork | `REVIEW_REQUIRED` / `REJECTED` |

---

## 3. Tiered Computer Vision Validation Pipeline

Every uploaded file undergoes sequential validation:

```
[Raw Uploaded File]
         │
         ▼
[Stage 1: File Integrity & Dimensional Checks]
  ├── Format Check (JPEG, PNG, WEBP)
  ├── Magic Byte / Header MIME Verification
  ├── File Size Limit (≤ 10 MB)
  └── Resolution Limit (≥ 128x128 px)
         │  (Failed -> REJECTED: Corrupt / Invalid File)
         ▼
[Stage 2: Photometric & Image Quality Gating (OpenCV)]
  ├── Brightness Gating: Mean intensity ≥ 30.0 (Failed -> REJECTED: Too Dark)
  ├── Overexposure Gating: Mean intensity ≤ 245.0 (Failed -> REVIEW_REQUIRED: Overexposed)
  ├── Sharpness Gating: Laplacian variance ≥ 50.0 (Failed -> REVIEW_REQUIRED: Blurry)
  └── Color Saturation & Variance: Uniform monochrome checks (Failed -> REJECTED)
         │  (Passed Sanity Checks)
         ▼
[Stage 3: Visual Electronic Gating & Content Classification]
  ├── Edge / Texture Density Analysis (circuits/edges vs flat natural surfaces)
  ├── Confidence Score Calibrated Gating:
  │     ├── Score ≥ 0.70  ==> ACCEPTED (Valid Electronic Device)
  │     ├── 0.40 ≤ Score < 0.70 ==> REVIEW_REQUIRED (Ambiguous / Low Confidence)
  │     └── Score < 0.40  ==> REJECTED (Unrelated / Non-Electronic Content)
```

---

## 4. Calibration Metrics & Error Bounds

- **Target False Acceptance Rate (FAR):** $< 5.0\%$ of non-electronic objects misclassified as accepted electronic waste.
- **Target False Rejection Rate (FRR):** $< 2.0\%$ of valid electronic devices incorrectly rejected.
- **Graceful Fallback:** Low-confidence submissions default to `REVIEW_REQUIRED` rather than false certainty, routing to human administrative/collector physical appraisal.
