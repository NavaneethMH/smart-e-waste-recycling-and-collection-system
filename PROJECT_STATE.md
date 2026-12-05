# Smart E-Waste Recycling and Collection Marketplace
## Project Memory & State Tracking (`PROJECT_STATE.md`)

*Maintained strictly as the single compact operational source of truth across development sessions.*

---

### 1. Project Title & Mission
**Smart E-Waste Recycling and Collection Marketplace**  
An enterprise-grade, multi-organization e-waste marketplace connecting:
- **Customers** who want transparent valuations and verified recycling for discarded electronics.
- **Registered Organizations** offering competitive, versioned provisional valuations, pickup dispatching, physical verification, and purchases.
- **Organization Employees/Collectors** who execute doorstep collections, record physical inspections, and manage partner handovers.
- **Authorized Recycling & Refurbishment Partners** who receive verified consignments.
- **Platform Administrators** who verify organizations, monitor AI confidence thresholds, and inspect global traceability.

### 2. Approved Technology Stack
| Layer | Technology |
|---|---|
| Frontend | React.js (Vite), Leaflet + OpenStreetMap |
| Backend | Python FastAPI, Pydantic v2 |
| Database | PostgreSQL (production) with SQLite fallback for isolated unit/integration test suites |
| ORM | SQLAlchemy 2.0 |
| AI / ML | PyTorch 2.0+ (ResNet18 dual-head), OpenCV (quality gating) |
| Security | JWT (python-jose), bcrypt (passlib) |
| Testing | pytest (11/11 passing), unittest (5/5 passing) |

### 3. Links to Reference Documents
All foundational specifications and architecture blueprints are in [`docs/`](docs/):
1. [Product Requirements Document (PRD)](docs/PRD.md)
2. [Software Requirements Specification (SRS)](docs/SRS.md)
3. [Technical Requirements Document (TRD)](docs/TRD.md)
4. [Business Model Canvas (BMC)](docs/BMC.md)
5. [Application Flow (AppFlow)](docs/AppFlow.md)
6. [System Architecture Document](docs/System_Architecture.md)
7. [Database Design / Backend Schema](docs/Database_Design_Backend_Schema.md)
8. [Backend API Specification](docs/Backend_API_Specification.md)
9. [AI/ML Technical Document](docs/AI_ML_Technical_Document.md)
10. [UI/UX Specification](docs/UI_UX_Specification.md)
11. [Test Plan & Test Cases](docs/Test_Plan_and_Test_Cases.md)
12. [Deployment & Configuration Guide](docs/Deployment_and_Configuration_Guide.md)
13. [Project Roadmap](docs/Project_Roadmap.md)
14. [Marketplace Architecture Blueprint (v2.0.0)](docs/MARKETPLACE_ARCHITECTURE_BLUEPRINT.md)

### 4. Current Roadmap Status
- **Current Phase:** **Phase 7: Deployment and Demonstration** (COMPLETED & VERIFIED)
- **Active Git Branch:** `feature/marketplace-v2` (tracking `origin/feature/marketplace-v2`)
- **Status:** Phase 7 deployment and demonstration verification successfully completed. Frontend Vite production build verified (2,180 modules, 0 errors, ~472 kB JS bundle). Backend FastAPI production configuration, JWT authentication, and database schema initialized with full multi-tenant isolation. Real PyTorch ResNet18 AI pipeline (`ml/weights/ewaste_resnet18.pth`) verified. All 11 end-to-end demonstration workflow stages executed and validated from customer registration through multi-angle submission, real AI valuation, marketplace offer selection, dispatching, field inspection, customer final decision, downstream certified partner handover, and full lifecycle traceability audit.

### 5. Architectural Reconciliation & Approved Key Decisions
1. **Organization Employee Assignment (Approved & Implemented):**
   - **Decision:** Collectors are employees bound strictly 1:1 to their parent organization (`OrganizationEmployee` entity with foreign key `organization_id`), not independent freelance entities.
   - **Data Boundary:** Collectors can only access collection tasks and inspections assigned to them by their own organization.
2. **Provisional Offer Generation (Approved with Constraints):**
   - **Decision:** Automatic provisional commercial offers are generated **only** by verified, active organizations that have compatible categories and valid, active pricing configurations. Offers are clearly designated as provisional estimates subject to physical verification and customer approval.
   - **Lineage Requirement:** Every provisional offer retains the exact `pricing_rule_version`, inputs, acquisition incentive formula, and calculation breakdown used to generate it.
3. **Database Migration Safety (Approved & Implemented):**
   - **Decision:** Non-destructive additive migration strategy. All existing customer accounts, e-waste submissions, purchase records, inspections, and partner handover audit history were strictly preserved. Tested against temporary copy before applying to `smart_ewaste_dev.db`.
   - **Compatibility:** Legacy single-platform records remain intact and queryable; new tables attach via safe nullable/foreign-key associations.
4. **Phase 1.1 Semantic Validation Decisions (Completed):**
   - **Decision:** Selected Option A (Shared ResNet18 Backbone with Dedicated Binary Semantic Head). Fine-tuned backbone model selected based on empirical validation calibration ($\tau = 0.35$).
   - **Dataset Characterization:** 96-image pilot negative benchmark created (`ml/data/distractor_manifest.csv`) across 8 classes including unsupported electronics and hard distractors.
   - **Backend Gating:** If `validation_outcome == 'REJECTED'`, the backend marks the submission rejected and halts valuation calculations immediately (`reference_valuation = None, marketplace_offers = []`).
5. **Phase 2 Tenant Isolation & Offer Selection (Completed):**
   - **Roles:** Dedicated `org_admin` role added alongside `admin`, `customer`, and `collector`.
   - **Tenant Isolation:** Enforced via `get_current_org_principal` dependency. Clients cannot access foreign organization data via URL tampering.
   - **Offer Selection:** Customer selects one offer; transaction atomically marks chosen offer `selected`, sets `Item.selected_organization_id`, and rejects competing offers.
6. **Phase 3 Valuation Engine & Lineage Architecture (Completed):**
   - **Separation of Concerns:** Platform Reference Valuation (`pricing_rules` $\to$ `Valuation`) is strictly decoupled from commercial organization offers (`organization_pricing_rules` $\to$ `MarketplaceOffer`).
   - **Concurrency-Safe Idempotency:** Implemented partial unique index `uq_active_offer_per_item_org` on `(item_id, organization_id)` where `offer_status == 'issued'`. Transactional fallback cleanly prevents duplicate active offers.
   - **Weight Safeguard:** Strict per_kg enforcement. If item weight is missing or invalid, the per_kg organization offer is cleanly skipped rather than substituting quantity.
   - **Lineage:** Immutable calculation breakdown stored in JSON format for every generated offer.
7. **Phase 4 Pricing Confidentiality & Multi-Org Dashboards (Completed):**
   - **Pricing Confidentiality:** Created `CustomerMarketplaceOfferResponse` which strips all internal organization base rates, margin percentages, and calculation lineage from customer-facing endpoints (`GET /items/{id}/offers`).
   - **Lineage Access Control:** Full pricing lineage on `GET /organizations/offers` is restricted strictly to `org_admin` (HTTP 403 for collectors, customers, and other organizations).
   - **Industrial Eco-Tech UI/UX:** Dark charcoal canvas (`#0B0F17`), emerald accent (`#059669`), tabular monospaced financial typography, WCAG 2.2 AA compliant focus states and contrast ratios. No fabricated information; real API response bindings with clean empty states.

8. **Phase 7 Deployment Readiness & Demonstration Audit (Completed & Verified):**
   - **Production Build Status:** Frontend production build generated via Vite (`frontend/dist/`), 2,180 modules, zero compilation warnings or errors, ~472 kB JS bundle.
   - **Hosting Scope Distinction:** Distinguishes between (1) the verified local production demonstration run and (2) external cloud hosting. External cloud infrastructure (AWS/Render/Docker host, managed PostgreSQL instance, TLS domain, cloud object storage) remains pending user authorization to avoid unapproved paid services or resource commitments.
   - **Lifecycle Workflow Reconciliation:** Reconciled taxonomy to a canonical 12-Stage Lifecycle (Stage 0: Master Data Seeding through Stage 11: Regulatory Audit Traceability).
   - **Valuation Logic Reconciliation:** Investigated the demonstration valuation spread (₹150 baseline vs ₹15,400 final purchase offer). Verified that the baseline transparent valuation is purely the Platform Reference Valuation (`cables` good = ₹150 default rate), whereas the final purchase offer was an adjusted commercial buyout determined during collector doorstep physical inspection based on verified commercial grade and condition.
   - **AI/ML Root Cause Analysis & Model Production Limitation:** Investigated the high-confidence (0.9168 combined, 0.9999 category) misclassification of smartphone test images as `cables`. Determined that during Phase 1.1 semantic gating training (`ml/train_semantic_gating.py`), only the semantic validation head was trained while category and condition heads remained untrained/randomly initialized on the ResNet18 backbone, leading to feature projection collapse on 2 dominant indices (`cables` and `tvs`). Full 80-image dataset evaluation confirmed an overall accuracy of 40% (Precision/Recall/F1: phones=0.0, computers=0.0, appliances=0.0, cables=0.50, tvs=0.67). **Limitation acknowledged:** The underlying model weights are explicitly documented as unsuitable for automated standalone production category classification without multi-task joint retraining.
   - **Silent Misclassification Prevention & Premature Purchase Guard:**
     1. Category Consistency Safeguard (`backend/app/api/v1/endpoints/items.py`): flags any mismatch between customer-declared category and AI prediction as `manual_review_required=True` with explicit audit logging.
     2. Unset Category Safeguard: submissions with no declared category automatically require physical verification (`manual_review_required=True`), preventing silent uncertainty bypass.
     3. Conditional Offer Exposure: Customer-facing APIs (`GET /items/{id}/offers`, `upload-and-assess`) mark offers as `is_conditional_estimate=True` with mandatory doorstep inspection notices while strictly redacting internal margin/rate lineage.
     4. Premature Purchase Rejection: `POST /items/{item_id}/customer-decision` blocks customer approval attempts if the item has not undergone physical inspection (`HTTP 400 Bad Request`).
   - **Targeted Test Coverage:** Validated via `backend/tests/test_category_safeguards.py` (2/2 passed).
   - **Terminology Standardization:** Verified and enforced the approved standard term "Platform Reference Valuation" across all endpoints, services, and documentation; eliminated unverified attributions to CPCB/KSPCB statutory rate floors.
   - **Real AI Inference:** FastAPI backend directly loads `ml/weights/ewaste_resnet18.pth` into `EWasteInferencePipeline` with dual-head ResNet18 and OpenCV quality checks. No simulated or mock data.
   - **Isolated Demonstration Script:** Validated via `scripts/run_phase7_demonstration.py`.

### 6. Mandatory Git, Commit and Push Policy (Section 16)
- **Branch Protection:** Never push directly to `main`. All marketplace evolution work is isolated on `feature/marketplace-v2`.
- **Phase Completion Gate:** Every roadmap phase must conclude with passing automated tests, secret/artifact sanitization, documentation update, clean atomic git commit, verified push to `feature/marketplace-v2`, and a formal phase completion report.
- **Safeguards:** No force-pushing, no destructive automated conflict resolution, no credential leaks, and zero modifications to unapproved scopes.

### 7. Test Suite Status
- **Backend Test Suite (Targeted Modules via pytest):** 30/30 passed across all 7 test modules:
  - `test_category_safeguards.py`: 2/2 passed (category discrepancy, conditional offers, premature purchase block, unset category fallback)
  - `test_marketplace_isolation.py`: 7/7 passed (including multi-tenant offer lineage access control)
  - `test_valuation_engine.py`: 8/8 passed
  - `test_backend_core.py`: 4/4 passed
  - `test_edge_cases.py`: 4/4 passed
  - `test_rbac.py`: 3/3 passed
  - `test_workflow_integration.py`: 2/2 passed (legacy + full multi-organization marketplace E2E workflow)
- **AI/ML Test Suite (`unittest ml/test_*.py`):** 6/6 passed
- **Frontend Automated Test Suite (`node --test frontend/tests/`):** 11/11 passed
- **Frontend Production Build (`npm run build`):** 2,180 modules transformed, 0 errors, clean distribution bundle
- **Static Analysis / Linter (`npm run lint`):** 0 errors

### 8. AI Model Improvement Roadmap Workstream (`Smart_E_Waste_AI_Model_Improvement_Roadmap.pdf`)
- **Status:** Stage 1 (Read-Only Audit) and Stage 2 (Dataset Acquisition & Preparation) completed in strict accordance with the approved roadmap.
- **Stage Approval Tracker:**
  - Stage 1 (Read-only audit): **Completed & Approved** (Commit `eb95c77`)
  - Stage 2 (Dataset acquisition & preparation): **Completed, Audited & Corrective Provenance Synchronized (v2.1) — Awaiting explicit user approval before Stage 3**
    - Deliverables:
      - Artifact Report: [stage2_dataset_acquisition_report.md](file:///C:/Users/ADMIN/.gemini/antigravity/brain/b7e29c0a-c88f-4900-9970-f486da3228ae/stage2_dataset_acquisition_report.md)
      - Manifest v2 (Preserved): `ml/data/dataset_manifest_v2.csv` (300 unique images across 5 balanced categories; 0 exact duplicates, 0 perceptual near-duplicates, 0 cross-split leakage; 70/15/15 partitions with locked test split).
      - Corrective Manifest v2.1: `ml/data/dataset_manifest_v2_1.csv` (Preserves all 300 records while adding full upstream `source_class`, exact `source_record_id`, 175 device UUID groups with 0 cross-split leakage, explicit `angle_ground_truth_status=UNVERIFIED_DEFAULT`, and `condition_ground_truth_status=UNVERIFIED_SYNTHETIC`).
      - Dataset Inventories: `ml/data/stage2_dataset_inventory.json` (v2.0.0) and `ml/data/stage2_dataset_inventory_v2_1.json` (v2.1.0 with IEEE FRUCT 2022 citation and license terms).
      - Provenance Map: `ml/data/provenance_map.json`.
  - Stage 3 (Training implementation): **Completed & Verified — Awaiting explicit user approval before Stage 4**
    - Deliverables:
      - Training Configuration: `ml/train_config.yaml` (NVIDIA T600 4 GB CUDA config, `batch_size=16`, AdamW, CosineAnnealingLR, 3-epoch frozen-backbone warm-up + 17-epoch joint fine-tuning, `early_stopping_patience=5`).
      - Joint Training Pipeline: `ml/train_joint.py` (trains semantic + category heads jointly; excludes condition head loss `condition_weight=0.0` due to `UNVERIFIED_SYNTHETIC` labels; enforces locked `test` split rejection; supports resumable checkpoints and `--dry-run`).
      - Automated Unit Tests: `ml/test_train_joint.py` (13/13 ML tests passing via `python -m unittest discover -s ml -p "test_*.py"`, plus CUDA `--dry-run` verified).
      - Production Weights Preserved: `ml/weights/ewaste_resnet18.pth` untouched; no training executed.
  - Stage 4 (Local model training): **Completed & Verified — Awaiting explicit user approval before Stage 5**
    - Hardware & Config: NVIDIA T600 Laptop GPU (4 GB VRAM), `batch_size=8`, `AdamW`, `CosineAnnealingLR`, 3-epoch frozen-backbone warm-up + joint fine-tuning, early stopping (`patience=5`) triggered at Epoch 12.
    - Training Duration & VRAM: `570.47s`, peak VRAM `372.3 MB`.
    - Best Candidate Checkpoint: `ml/weights/candidates/ewaste_resnet18_v2_candidate_best.pt` (Epoch 7, `val_loss=0.3181`).
    - Validation Metrics (Val Split Only; Test Split Locked):
      - Semantic Head: `100.00%` accuracy, `1.0000` macro-F1 (support: 16 non-electronic, 45 electronic).
      - Category Head: `86.67%` accuracy, `0.8676` macro-F1, `0.8676` weighted-F1 (support: 9 per class).
      - Condition Head: Excluded (`condition_weight=0.0`, no gradients, no metrics reported).
    - Production Weights Preserved: `ml/weights/ewaste_resnet18.pth` (`sha256: a4073fd0aa13b566`) untouched.
  - Stage 5 (Independent evaluation): **Completed & Verified — NO-GO for autonomous production classification (Awaiting user decision before Stage 6)**
    - Checkpoint Evaluated: `ml/weights/candidates/ewaste_resnet18_v2_candidate_best.pt` (Epoch 7, `sha256: 112003d77620d5e9`).
    - Locked Test Set Results (45 electronic + 16 non-electronic):
      - Semantic Validation: `100.00%` accuracy (`FP=0`, `FN=0`, `ECE=0.0025`).
      - Category Classification: `77.78%` accuracy (`35/45`, 95% Wilson CI `[0.6373, 0.8746]`), Macro-F1 `0.7838`, `ECE=0.0890`.
      - Condition Head: Excluded (no metrics reported; physical inspection remains authoritative).
    - Target Comparison: Below aspirational targets (90% overall accuracy, 85% per-class recall/F1).
    - Evaluation Script & Logs: `ml/evaluate_stage5.py`, `ml/logs/stage5_evaluation_results.json`.
  - Stage 6 (Backend integration): **Completed & Hardened (Restricted Shadow Mode — Uncommitted, Awaiting Push Authorization)**
    - Shadow Mode Service: `backend/app/services/shadow_inference_service.py` (loads `ml/weights/candidates/ewaste_resnet18_v2_candidate_best.pt` once with thread-safe `threading.Lock`, uses Stage 5 preprocessing & class mappings, excludes condition head, logs to `ml/logs/shadow_predictions.jsonl` with 5 MB rotation, isolates all inference/log errors).
    - Endpoint Integration: `backend/app/api/v1/endpoints/items.py` schedules shadow inference via FastAPI `BackgroundTasks` on eligible submissions (`SHADOW_MODEL_ENABLED=True`), keeping customer-facing predictions, valuations, and offers 100% isolated.
    - Configuration & Rollback: `backend/app/core/config.py` (`SHADOW_MODEL_ENABLED`, `SHADOW_MODEL_WEIGHTS_PATH`, `SHADOW_MODEL_VERSION`, `SHADOW_LOG_PATH`).
    - Verification: `test_shadow_mode.py` (5/5), `test_category_safeguards.py` (2/2), `test_marketplace_isolation.py` (7/7), `test_workflow_integration.py` (2/2) — 16/16 passed in 17.31s (outside Windows sandbox); ML unit tests 13/13 passed.
    - Production Weights Preserved: `ml/weights/ewaste_resnet18.pth` (`sha256: a4073fd0aa13b566`) untouched.
- **Mandatory Operating Protocol:**
  - Locate and review `Smart_E_Waste_AI_Model_Improvement_Roadmap.pdf` before and after every stage.
  - Strict stage approval gates: Stop execution after presenting the Roadmap Compliance Report for each stage and wait for explicit user approval before proceeding.

### 9. Next Roadmap Task
- Stop and wait for user's explicit authorization to proceed to **Stage 3: Training Implementation**.
- Do NOT begin Stage 3 execution until explicitly authorized.
