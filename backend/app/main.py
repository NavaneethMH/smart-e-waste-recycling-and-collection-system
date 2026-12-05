from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from sqlalchemy import text
from backend.app.core.config import settings
from backend.app.core.database import engine, Base, get_db
from backend.app.api.v1.endpoints import auth, items, admin, collector, organizations

# Create DB tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Smart E-Waste Recycling and Collection System API",
    version="1.0.0",
    description="Backend API supporting e-waste multi-angle image submission, AI provisional valuation, collection scheduling, inspection, and partner handover."
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/v1")
app.include_router(items.router, prefix="/api/v1")
app.include_router(admin.router, prefix="/api/v1")
app.include_router(collector.router, prefix="/api/v1")
app.include_router(organizations.router, prefix="/api/v1")

@app.get("/health", tags=["System"])
def health_check(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
        db_status = "connected"
    except Exception:
        db_status = "disconnected"

    return {
        "status": "healthy" if db_status == "connected" else "degraded",
        "version": "1.0.0",
        "database": db_status,
        "timestamp": datetime.now(timezone.utc)
    }

@app.get("/", tags=["System"])
def root():
    return {
        "system": "Smart E-Waste Recycling and Collection System API",
        "status": "operational",
        "docs_url": "/docs"
    }
