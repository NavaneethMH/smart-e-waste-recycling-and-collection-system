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
- **Current Phase:** **Phase 2: Database Marketplace Schema, Migrations & Organization Isolation APIs** (COMPLETED & READY FOR PHASE 3 AUTHORIZATION)
- **Active Git Branch:** `feature/marketplace-v2` (tracking `origin/feature/marketplace-v2`)
- **Status:** Phase 2 complete. Implemented non-destructive additive migrations (`migrate_phase2.py`) introducing `organizations`, `organization_employees`, `organization_pricing_rules`, and `marketplace_offers`. Enforced 1:1 employee organization binding, org_admin role, versioned pricing rules, tenant isolation, and transactional customer offer selection. All 18 backend tests and 6 ML tests passing.

### 5. Architectural Reconciliation & Approved Key Decisions
1. **Organization Employee Assignment (Approved & Implemented):**
   - **Decision:** Collectors are employees bound strictly 1:1 to their parent organization (`OrganizationEmployee` entity with foreign key `organization_id`), not independent freelance entities.
   - **Data Boundary:** Collectors can only access collection tasks and inspections assigned to them by their own organization.
2. **Provisional Offer Generation (Approved with Constraints):**
   - **Decision:** Automatic provisional offers must be generated **only** by verified, active organizations that have compatible categories and valid, active pricing configurations.
   - **Lineage Requirement:** Every provisional offer must retain the exact `pricing_rule_version_id`, input factors, and valuation calculation breakdown used to generate it.
3. **Database Migration Safety (Approved & Implemented):**
   - **Decision:** Non-destructive additive migration strategy. All existing customer accounts, e-waste submissions, purchase records, inspections, and partner handover audit history were strictly preserved. Tested against temporary copy before applying to `smart_ewaste_dev.db`.
   - **Compatibility:** Legacy single-platform records remain intact and queryable; new tables (`organizations`, `organization_employees`, `organization_pricing_rules`, `marketplace_offers`) attach via safe nullable/foreign-key associations.
4. **Phase 1.1 Semantic Validation Decisions (Completed):**
   - **Decision:** Selected Option A (Shared ResNet18 Backbone with Dedicated Binary Semantic Head). Fine-tuned backbone model selected based on empirical validation calibration ($\tau = 0.35$).
   - **Dataset Characterization:** 96-image pilot negative benchmark created (`ml/data/distractor_manifest.csv`) across 8 classes including unsupported electronics and hard distractors. Documented explicitly as a pilot dataset pending real-world scale-up.
   - **Backend Gating:** If `validation_outcome == 'REJECTED'`, the backend marks the submission rejected and halts valuation calculations immediately (`valuation = None`).
5. **Phase 2 Tenant Isolation & Offer Selection (Completed):**
   - **Roles:** Dedicated `org_admin` role added alongside `admin`, `customer`, and `collector`.
   - **Tenant Isolation:** Enforced via `get_current_org_principal` dependency. Clients cannot access foreign organization data via URL tampering.
   - **Offer Selection:** Customer selects one offer; transaction atomically marks chosen offer `selected`, sets `Item.selected_organization_id`, and rejects competing offers.

### 6. Mandatory Git, Commit and Push Policy (Section 16)
- **Branch Protection:** Never push directly to `main`. All marketplace evolution work is isolated on `feature/marketplace-v2`.
- **Phase Completion Gate:** Every roadmap phase must conclude with passing automated tests, secret/artifact sanitization, documentation update, clean atomic git commit, verified push to `feature/marketplace-v2`, and a formal phase completion report.
- **Safeguards:** No force-pushing, no destructive automated conflict resolution, no credential leaks, and zero modifications to unapproved scopes.

### 7. Test Suite Status
- **Backend Test Suite (`pytest backend/tests/ -v`):** 18/18 passed (including all 6 marketplace isolation and RBAC tests)
- **AI/ML Test Suite (`unittest ml/test_*.py`):** 6/6 passed
- **Frontend Build (`npm run build`):** 2,179 modules transformed, 0 errors

### 8. Next Roadmap Task
- Stop and wait for user's explicit authorization to begin **Phase 3: Multi-Organization Valuation Engine & AI Assessment Integration**.
- Do NOT begin Phase 3 until explicitly authorized.
