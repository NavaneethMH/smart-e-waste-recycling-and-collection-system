from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session
from sqlalchemy import func
from backend.app.core.database import get_db
from backend.app.models.models import (
    User, Item, CollectionRequest, Inspection, HandoverRecord,
    Valuation, AIAssessment, Partner, CollectorProfile
)
from backend.app.api.v1.endpoints.auth import require_admin

router = APIRouter(prefix="/admin", tags=["Admin Operations"])

class RoleUpdateRequest(BaseModel):
    role: str

class CollectorAssignmentRequest(BaseModel):
    request_id: str
    collector_id: str

@router.get("/stats")
def get_system_stats(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    total_users = db.query(User).count()
    total_customers = db.query(User).filter(User.role == "customer").count()
    total_collectors = db.query(User).filter(User.role == "collector").count()
    
    total_items = db.query(Item).count()
    submitted_items = db.query(Item).filter(Item.status == "submitted").count()
    assessed_items = db.query(Item).filter(Item.status == "assessed").count()
    inspected_items = db.query(Item).filter(Item.status == "inspected").count()
    completed_items = db.query(Item).filter(Item.status == "completed").count()

    total_provisional_val = db.query(func.sum(Valuation.provisional_amount)).scalar() or 0.0
    total_final_val = db.query(func.sum(Valuation.final_offer_amount)).scalar() or 0.0

    handovers_count = db.query(HandoverRecord).count()

    return {
        "users": {
            "total": total_users,
            "customers": total_customers,
            "collectors": total_collectors
        },
        "items": {
            "total": total_items,
            "submitted": submitted_items,
            "assessed": assessed_items,
            "inspected": inspected_items,
            "completed": completed_items
        },
        "financials": {
            "total_provisional_value": float(total_provisional_val),
            "total_final_value": float(total_final_val)
        },
        "handovers_count": handovers_count
    }

@router.get("/users")
def list_all_users(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    users = db.query(User).order_by(User.created_at.desc()).all()
    return [
        {
            "id": u.id,
            "full_name": u.full_name,
            "email": u.email,
            "phone": u.phone,
            "role": u.role,
            "is_active": u.is_active,
            "created_at": u.created_at
        }
        for u in users
    ]

@router.patch("/users/{user_id}/role")
def update_user_role(
    user_id: str,
    req: RoleUpdateRequest,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    allowed_roles = ["customer", "collector", "partner", "admin"]
    if req.role not in allowed_roles:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid role. Must be one of {allowed_roles}"
        )
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    
    user.role = req.role
    # If role changed to collector, ensure CollectorProfile exists
    if req.role == "collector":
        profile = db.query(CollectorProfile).filter(CollectorProfile.user_id == user.id).first()
        if not profile:
            new_profile = CollectorProfile(user_id=user.id, service_area="Bengaluru Metro")
            db.add(new_profile)
            
    db.commit()
    db.refresh(user)
    return {"success": True, "message": f"User role updated to {user.role}", "user": {
        "id": user.id,
        "email": user.email,
        "role": user.role
    }}

@router.get("/collectors")
def list_collectors(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    collectors = db.query(User).filter(User.role == "collector").all()
    return [
        {
            "id": c.id,
            "full_name": c.full_name,
            "email": c.email,
            "phone": c.phone
        }
        for c in collectors
    ]

@router.post("/assign-collector")
def assign_collector_to_request(
    payload: CollectorAssignmentRequest,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    req = db.query(CollectionRequest).filter(CollectionRequest.id == payload.request_id).first()
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Collection request not found")
    
    collector = db.query(User).filter(User.id == payload.collector_id, User.role == "collector").first()
    if not collector:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Target user is not a verified collector")
    
    req.collector_id = collector.id
    req.status = "assigned"
    db.commit()
    db.refresh(req)
    return {"success": True, "message": "Collector assigned successfully", "request": req}

@router.get("/collection-requests")
def list_all_collection_requests(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    requests = db.query(CollectionRequest).order_by(CollectionRequest.requested_at.desc()).all()
    results = []
    for r in requests:
        item = db.query(Item).filter(Item.id == r.item_id).first()
        collector = db.query(User).filter(User.id == r.collector_id).first() if r.collector_id else None
        results.append({
            "id": r.id,
            "item_id": r.item_id,
            "item_name": item.item_name if item else "Unknown",
            "customer_id": r.customer_id,
            "collector_id": r.collector_id,
            "collector_name": collector.full_name if collector else "Unassigned",
            "pickup_address": r.pickup_address,
            "status": r.status,
            "requested_at": r.requested_at
        })
    return results

@router.get("/partners")
def list_partners(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    partners = db.query(Partner).all()
    return partners

@router.get("/handovers")
def list_handovers(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    records = db.query(HandoverRecord).order_by(HandoverRecord.handed_over_at.desc()).all()
    results = []
    for h in records:
        item = db.query(Item).filter(Item.id == h.item_id).first()
        partner = db.query(Partner).filter(Partner.id == h.partner_id).first()
        collector = db.query(User).filter(User.id == h.collector_id).first() if h.collector_id else None
        results.append({
            "id": h.id,
            "item_id": h.item_id,
            "item_name": item.item_name if item else "Unknown",
            "partner_id": h.partner_id,
            "partner_name": partner.partner_name if partner else "Unknown",
            "collector_name": collector.full_name if collector else "Unknown",
            "transfer_status": h.transfer_status,
            "handover_notes": h.handover_notes,
            "handed_over_at": h.handed_over_at
        })
    return results
