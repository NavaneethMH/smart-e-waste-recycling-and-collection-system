# Smart E-Waste Recycling System – Demo Guide

> **Audience:** Project evaluators, testers, and contributors  
> **Last updated:** Phase 7

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Quick Start](#quick-start)
3. [Step-by-Step Demo Flow](#step-by-step-demo-flow)
4. [API Endpoint Reference](#api-endpoint-reference)
5. [Running the Test Suite](#running-the-test-suite)
6. [Known Limitations](#known-limitations)
7. [Troubleshooting](#troubleshooting)

---

## Prerequisites

| Requirement | Minimum Version | Check |
|---|---|---|
| Python | 3.10 | `python --version` |
| Node.js | 18 | `node --version` |
| npm | 9 | `npm --version` |
| Git | any | `git --version` |
| PyTorch | 2.0+ | `python -c "import torch; print(torch.__version__)"` |
| OpenCV | 4.5+ | `python -c "import cv2; print(cv2.__version__)"` |

> **GPU:** CUDA-capable GPU is optional. Training and inference fall back to CPU automatically.

### Python packages

```powershell
pip install -r backend/requirements.txt
pip install torch torchvision    # if not already installed
pip install opencv-python-headless
```

### ML Model Weights

The trained model weights are **not committed to git** (file size). Generate them before running the AI assessment feature:

```powershell
$env:PYTHONPATH = "."
python ml/train.py
```

Expected output: `ml/weights/ewaste_resnet18.pth` (~44 MB)

Training takes ~2 minutes on GPU, ~15 minutes on CPU.

---

## Quick Start

### Option A – Automated (Windows PowerShell)

```powershell
# From the project root
.\run_dev.ps1
```

This opens two new PowerShell windows: one for the backend (port 8000) and one for the frontend (port 5173).

### Option B – Manual

**Terminal 1 – Backend:**

```powershell
$env:PYTHONPATH = "."
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

**Terminal 2 – Frontend:**

```powershell
cd frontend
npm install      # first time only
npm run dev
```

**Access:**

| Service | URL |
|---|---|
| Frontend SPA | http://localhost:5173 |
| Backend API | http://127.0.0.1:8000 |
| Swagger UI | http://127.0.0.1:8000/docs |
| ReDoc | http://127.0.0.1:8000/redoc |
| Health check | http://127.0.0.1:8000/health |

---

## Step-by-Step Demo Flow

This flow mirrors the **AppFlow document** end-to-end.

### Step 1 – Customer Registration

1. Open http://localhost:5173
2. Click **Login / Register** in the navbar
3. Switch to the **Register** tab
4. Fill in name, email, and password (min 8 characters)
5. Submit → the server always assigns the `customer` role; no client-supplied role is accepted

**API equivalent:**
```http
POST /api/v1/auth/register
Content-Type: application/json

{ "name": "Alice", "email": "alice@example.com", "password": "Secure123!" }
```

---

### Step 2 – Customer Login

1. Switch to the **Login** tab; enter credentials
2. On success a JWT token is stored in `localStorage` and the navbar shows the user's name and role

**API equivalent:**
```http
POST /api/v1/auth/login
Content-Type: application/x-www-form-urlencoded

username=alice@example.com&password=Secure123!
```

---

### Step 3 – Submit an E-Waste Item

1. Click **Submit Item** in the navbar
2. Fill in: title, description, e-waste category (Smartphone / Laptop / TV / Appliance / Other)
3. Click **Submit** → the item is created with status `pending_assessment`

**API equivalent:**
```http
POST /api/v1/items
Authorization: Bearer <token>
Content-Type: application/json

{ "title": "Old iPhone 11", "description": "Cracked screen, working battery", "category": "smartphone" }
```

---

### Step 4 – Upload Images & AI Assessment

Upload up to 4 angle-specific images. The AI pipeline:
- Validates images via OpenCV (rejects dark/corrupt files)
- Runs ResNet18 dual-head inference (category + condition)
- Aggregates multi-angle results
- Flags `manual_review_required: true` if confidence < 0.70
- Returns a **provisional valuation** (not a binding offer)

**API equivalent:**
```http
POST /api/v1/items/{item_id}/upload-and-assess
Authorization: Bearer <token>
Content-Type: multipart/form-data

files=@front.jpg; files=@back.jpg
```

> **Disclaimer:** Provisional valuations are AI estimates only. Final price is set by a certified collector after physical inspection.

---

### Step 5 – Schedule Collection

1. From the Dashboard, open an assessed item
2. Click **Schedule Collection** (placeholder – scheduling UI shows request created)

**API equivalent:**
```http
POST /api/v1/items/{item_id}/schedule-collection
Authorization: Bearer <token>
Content-Type: application/json

{ "preferred_date": "2026-12-01", "address": "123 MG Road, Bengaluru" }
```

---

### Step 6 – Collector Inspection (Admin/Collector role)

> This step requires a user with `collector` or `admin` role. Create one directly in the database or via a future admin endpoint.

```http
POST /api/v1/items/{item_id}/inspect-and-finalize
Authorization: Bearer <collector_token>
Content-Type: application/json

{ "condition_verified": "good", "final_offer_amount": 1800.00, "notes": "Minor screen damage" }
```

---

### Step 7 – Customer Decision

The customer accepts or declines the final offer:

```http
POST /api/v1/items/{item_id}/customer-decision
Authorization: Bearer <token>
Content-Type: application/json

{ "decision": "accept" }
```

Accepting sets item status to `completed` and creates a Purchase record.

---

### Step 8 – Audit Trail

Retrieve the full workflow state for any item:

```http
GET /api/v1/items/{item_id}
Authorization: Bearer <token>
```

Returns item details, AI assessment, provisional and final valuations, collection request, inspection, and purchase record.

---

## API Endpoint Reference

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public | Register new customer |
| `POST` | `/api/v1/auth/login` | Public | Login, receive JWT |
| `GET` | `/api/v1/auth/me` | Bearer | Current user profile |
| `POST` | `/api/v1/items` | Bearer | Create e-waste item |
| `GET` | `/api/v1/items` | Bearer | List own items (customer) or all (admin/collector) |
| `GET` | `/api/v1/items/{item_id}` | Bearer | Full item audit trail |
| `POST` | `/api/v1/items/{item_id}/upload-and-assess` | Bearer | Upload images + run AI assessment |
| `POST` | `/api/v1/items/{item_id}/schedule-collection` | Bearer | Schedule pickup |
| `POST` | `/api/v1/items/{item_id}/inspect-and-finalize` | Bearer (collector/admin) | Physical inspection + final offer |
| `POST` | `/api/v1/items/{item_id}/customer-decision` | Bearer | Accept or decline final offer |
| `GET` | `/health` | Public | Liveness + DB connectivity |

---

## Running the Test Suite

### Backend (pytest)

```powershell
# From project root
pytest backend/tests/ -v
```

Expected: **8 tests passed** (core auth/items + workflow integration + edge cases)

```
backend/tests/test_backend_core.py::test_user_registration_and_login      PASSED
backend/tests/test_backend_core.py::test_duplicate_registration_rejected   PASSED
backend/tests/test_backend_core.py::test_wrong_password_rejected           PASSED
backend/tests/test_backend_core.py::test_invalid_token_rejected            PASSED
backend/tests/test_backend_core.py::test_role_escalation_rejected          PASSED
backend/tests/test_backend_core.py::test_cross_user_item_isolation         PASSED
backend/tests/test_backend_core.py::test_submit_and_list_items             PASSED
backend/tests/test_workflow_integration.py::test_full_item_workflow        PASSED
backend/tests/test_edge_cases.py::test_dark_image_detection                PASSED
backend/tests/test_edge_cases.py::test_corrupt_file_upload_handling        PASSED
backend/tests/test_edge_cases.py::test_unauthorized_inspection_attempt_by_customer  PASSED
```

### ML Pipeline

```powershell
$env:PYTHONPATH = "."
python -m unittest ml/test_dataset.py ml/test_pipeline.py -v
```

Expected: **5 tests passed**

### Frontend Build

```powershell
cd frontend
npm run build
```

Expected: Build succeeds with no errors (~2000+ modules bundled).

---

## Known Limitations

| Limitation | Detail |
|---|---|
| **Database** | SQLite used for local development. PostgreSQL required for production (see `Deployment_and_Configuration_Guide.md`). |
| **AI Accuracy** | 60% category / 40% condition accuracy on synthetic dataset. Real accuracy requires a labeled real-world dataset (see `AI_ML_Technical_Document.md`). |
| **Model weights not in git** | Run `python ml/train.py` before first use; weights land at `ml/weights/ewaste_resnet18.pth`. |
| **Physical inspection is mocked** | The inspect-and-finalize endpoint accepts any amount; no real collector app exists yet. |
| **Collection scheduling** | No real logistics integration; `preferred_date` and `address` are stored but not acted on. |
| **Payment processing** | Payment model is in the DB schema but no payment gateway is integrated. |
| **Role assignment** | Only `customer` role is assignable at registration. `collector` and `admin` roles must be assigned directly in the database or via a future admin endpoint. |
| **Uploads directory** | `uploads/` is created at runtime and excluded from git; it is not cleaned up between test runs. |
| **Frontend image capture** | Multi-angle capture is a guided upload UI; no native camera integration in this prototype. |

---

## Troubleshooting

### Backend won't start – `SECRET_KEY` error

```
ValueError: SECRET_KEY must be at least 32 characters
```

**Fix:** Ensure `.env` exists and `SECRET_KEY` is ≥ 32 characters with no default.

```powershell
Copy-Item .env.example .env
# Then edit .env and set a real SECRET_KEY
```

---

### `ModuleNotFoundError: No module named 'backend'`

**Fix:** Set `PYTHONPATH` before running:

```powershell
$env:PYTHONPATH = "."
pytest backend/tests/ -v
```

---

### Model weights missing on inference

```
FileNotFoundError: ml/weights/ewaste_resnet18.pth
```

**Fix:**

```powershell
$env:PYTHONPATH = "."
python ml/train.py
```

---

### Frontend API calls fail with CORS error

**Fix:** Ensure the backend is running on `http://127.0.0.1:8000` and `VITE_API_BASE` in `frontend/.env` matches.

```
VITE_API_BASE=http://127.0.0.1:8000/api/v1
```

---

### bcrypt / passlib version conflict

```
AttributeError: module 'bcrypt' has no attribute '__about__'
```

**Fix:** Pin bcrypt to 4.0.1 (passlib 1.7.4 is incompatible with bcrypt ≥ 5.0.0):

```powershell
pip install bcrypt==4.0.1
```
