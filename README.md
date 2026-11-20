# Smart E-Waste Recycling and Collection System

> **A full-stack AI-assisted platform for responsible e-waste collection, valuation, and recycling in urban India.**

[![Python](https://img.shields.io/badge/Python-3.10%2B-blue)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-green)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB)](https://react.dev/)
[![PyTorch](https://img.shields.io/badge/PyTorch-2.0%2B-EE4C2C)](https://pytorch.org/)
[![License](https://img.shields.io/badge/License-MIT-lightgrey)](LICENSE)

---

## Overview

The Smart E-Waste Recycling and Collection System enables customers to submit electronic waste items, receive AI-powered condition assessments and provisional valuations, schedule doorstep pickup, and get certified collector inspection with final pricing — all via a web interface.

**Key capabilities:**
- 📱 Multi-category e-waste classification (Smartphone, Laptop, TV, Appliance, Other)
- 🤖 ResNet18 dual-head AI model: condition + category inference with confidence gating
- 💰 Provisional valuation based on Karnataka SPCB baseline rates
- 🚚 Collection scheduling with hub network (Bengaluru)
- 🔒 JWT-based auth, role-controlled access, bcrypt password hashing
- 📊 Full audit trail per item (assessment → valuation → inspection → purchase)

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, Vite, Leaflet.js |
| **Backend API** | FastAPI (Python 3.10+), SQLAlchemy 2.0, Pydantic v2 |
| **AI/ML** | PyTorch 2.0+, ResNet18, OpenCV |
| **Database** | SQLite (local dev) · PostgreSQL (production) |
| **Auth** | JWT (python-jose), bcrypt (passlib) |
| **Testing** | pytest, httpx, unittest |

---

## Project Structure

```
mini-project/
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/   # auth.py, items.py
│   │   ├── core/               # config.py, database.py, security.py
│   │   ├── models/             # SQLAlchemy ORM models (13 entities)
│   │   ├── schemas/            # Pydantic request/response schemas
│   │   ├── services/           # valuation_service.py
│   │   └── main.py             # FastAPI app entrypoint
│   ├── tests/                  # pytest test modules
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/         # Navbar, AuthModal, Dashboard, ItemSubmission, CollectionMap
│   │   ├── services/api.js     # JWT-aware HTTP client
│   │   └── App.jsx
│   ├── .env.example
│   └── package.json
├── ml/
│   ├── data/                   # Dataset manifest and specification
│   ├── models/model.py         # EWasteClassifier (ResNet18 dual-head)
│   ├── weights/                # Trained model weights (not in git)
│   ├── train.py                # Training script
│   ├── evaluate.py             # Evaluation script
│   ├── inference.py            # EWasteInferencePipeline
│   ├── data_utils.py           # OpenCV validation helpers
│   └── test_pipeline.py        # ML unit tests
├── docs/                       # All specification documents
├── run_dev.ps1                 # Windows dev launcher (starts both servers)
├── .env.example                # Backend env template
├── PROJECT_STATE.md            # Phase-by-phase progress log
└── README.md                   # This file
```

---

## Quick Start

### 1. Clone

```powershell
git clone https://github.com/NavaneethMH/smart-e-waste-recycling-and-collection-system.git
cd smart-e-waste-recycling-and-collection-system
```

### 2. Backend environment

```powershell
# Copy and configure backend env
Copy-Item .env.example .env
# Edit .env: set SECRET_KEY (≥ 32 chars) and DATABASE_URL

# Install Python dependencies
pip install -r backend/requirements.txt
```

### 3. Frontend environment

```powershell
cd frontend
Copy-Item .env.example .env   # sets VITE_API_BASE
npm install
cd ..
```

### 4. Train the AI model (first time only)

```powershell
$env:PYTHONPATH = "."
python ml/train.py
# Output: ml/weights/ewaste_resnet18.pth
```

### 5. Start the application

```powershell
.\run_dev.ps1
```

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend API | http://127.0.0.1:8000 |
| Swagger UI | http://127.0.0.1:8000/docs |
| Health | http://127.0.0.1:8000/health |

---

## Running Tests

### Backend

```powershell
pytest backend/tests/ -v
# Expected: 11 passed
```

### ML Pipeline

```powershell
$env:PYTHONPATH = "."
python -m unittest ml/test_dataset.py ml/test_pipeline.py -v
# Expected: 5 passed
```

### Frontend build check

```powershell
cd frontend
npm run build
```

---

## Demo Flow

See [`docs/DEMO_GUIDE.md`](docs/DEMO_GUIDE.md) for the full step-by-step demo walkthrough including:
- Customer registration and login
- Item submission and AI image assessment
- Collection scheduling
- Collector inspection and final offer
- Customer acceptance and purchase completion

---

## Documentation

All specification documents are in [`docs/`](docs/):

| Document | Description |
|---|---|
| `PRD.md` | Product Requirements |
| `SRS.md` | Software Requirements Specification |
| `TRD.md` | Technical Requirements Document |
| `AppFlow.md` | Application Flow and User Journeys |
| `System_Architecture.md` | System Architecture Overview |
| `Database_Design_Backend_Schema.md` | Database Schema (13 entities) |
| `Backend_API_Specification.md` | Full REST API specification |
| `AI_ML_Technical_Document.md` | AI/ML pipeline design and model details |
| `UI_UX_Specification.md` | Frontend UI/UX guidelines |
| `Test_Plan_and_Test_Cases.md` | Test strategy and test cases |
| `Deployment_and_Configuration_Guide.md` | Production deployment guide |
| `Project_Roadmap.md` | Development roadmap (Phases 0–7) |
| `BMC.md` | Business Model Canvas |

---

## Security Notes

- Passwords hashed with bcrypt (cost factor 12)
- JWT tokens expire after 30 minutes (configurable)
- `SECRET_KEY` has no default; application fails fast if missing or < 32 chars
- Registration always assigns `customer` role; role escalation is server-controlled
- All 401 responses include `WWW-Authenticate: Bearer`
- Timing-safe dummy hash used in login to prevent user enumeration

---

## Known Limitations

- SQLite for local dev; PostgreSQL required for production
- AI model trained on synthetic data (60% category accuracy); real dataset needed for production
- Model weights excluded from git (run `python ml/train.py` to generate)
- No payment gateway integrated (data model ready)
- Collector and admin role assignment requires direct DB access in this prototype

---

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feat/your-feature`
3. Follow the phased roadmap and update `PROJECT_STATE.md`
4. Run all tests before submitting a PR
5. Open a Pull Request against `main`

---

## License

MIT License – see [LICENSE](LICENSE) for details.

---

*Built as a mini-project demonstrating AI-assisted e-waste management for sustainable urban recycling.*
