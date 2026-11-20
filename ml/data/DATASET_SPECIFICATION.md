# Smart E-Waste Classification Dataset Specification and Protocol

**Document Reference:** [Smart_E_Waste_Recycling_System_AI_ML_Technical_Document.md](../Smart_E_Waste_Recycling_System_AI_ML_Technical_Document.md)  
**Roadmap Phase:** Phase 1 (Dataset collection and preparation)  
**Status:** Approved Specification  

---

## 1. Supported Categories

The initial prototype supports 5 standardized e-waste categories:

| Category ID | Category Name | Example Items Included | Items Excluded |
|---|---|---|---|
| 0 | `phones` | Smartphones, feature phones, mobile phones | Battery-only packs, loose phone covers |
| 1 | `computers` | Laptops, notebooks, desktop towers, CPU cabinets | Standalone loose computer mice/keyboards |
| 2 | `tvs` | Flat-panel TVs, CRT monitors, computer monitors | Projectors, remotes alone |
| 3 | `cables` | USB cables, power cords, HDMI/VGA cables, chargers | Loose structural wires, non-electronic wire |
| 4 | `appliances` | Microwaves, toasters, blenders, electric kettles | Large white goods (refrigerators, washers) |

---

## 2. Visible-Condition Assessment Rubric

Visible physical condition is evaluated independently of internal hardware functionality:

| Condition Label | Visual Definition | Evaluation Criteria |
|---|---|---|
| `good` | Little or no visible external damage | Clean casing, intact screen/glass, minor cosmetic smudges or microscopic micro-scratches only. |
| `mild` | Minor scratches, dents, cracks, or visible wear | Visible scratches on body, small screen crack not obscuring display, paint peeling, minor casing dents. |
| `damaged` | Major visible damage, broken components, or severe deformation | Shattered display, broken casing exposing internal circuits, bent chassis, missing buttons/ports, severed cord. |

> **Crucial Rule:** The visible condition label describes physical cosmetic state only. It does **not** confirm power-on, functional capability, or component integrity.

---

## 3. Multi-Angle Capture Instructions

For customer submissions and dataset acquisition, items are documented across multiple views:
1. **Front View (Primary):** Full whole-device frontal view showing screen/face.
2. **Rear View:** Rear casing view showing model label, manufacturer markings, battery cover.
3. **Side / Angle Views:** Left/right/top edges displaying ports, buttons, thickness.
4. **Damage Close-up (if applicable):** Detailed close-up focusing directly on cracks, dents, frayed insulation, or broken parts.

---

## 4. Directory Layout & Split Strategy

The dataset directory layout follows torchvision `ImageFolder` standard structure, with metadata linking multi-angle views:

```text
data/
├── dataset_manifest.csv
├── train/
│   ├── phones/
│   ├── computers/
│   ├── tvs/
│   ├── cables/
│   └── appliances/
├── val/
│   ├── phones/
│   ├── computers/
│   ├── tvs/
│   ├── cables/
│   └── appliances/
└── test/
    ├── phones/
    ├── computers/
    ├── tvs/
    ├── cables/
    └── appliances/
```

### Data Splitting Rules:
- **Ratio:** 70% Training, 15% Validation, 15% Held-out Test.
- **Strict Anti-Leakage Rule:** All images of the same physical item/device (different angles) MUST be grouped into the same split. Splitting is done by Item ID (`item_id`), not by individual image file.

---

## 5. Dataset Manifest Format (`dataset_manifest.csv`)

Every collected image has an entry in `dataset_manifest.csv` with the following columns:
- `image_id`: Unique identifier (e.g., `IMG_00001.jpg`)
- `item_id`: Unique identifier of the physical item (grouping all angles)
- `category`: One of `phones`, `computers`, `tvs`, `cables`, `appliances`
- `visible_condition`: One of `good`, `mild`, `damaged`
- `split`: One of `train`, `val`, `test`
- `angle`: One of `front`, `rear`, `side`, `closeup`, `other`
- `source`: Source identifier / provenance
- `license`: Open access license (e.g., CC-BY, Public Domain, Academic Research)
- `resolution_w`: Pixel width
- `resolution_h`: Pixel height
- `is_valid`: Boolean flag (passed corruption & blur checks)
