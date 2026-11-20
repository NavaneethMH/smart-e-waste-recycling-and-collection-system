from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from backend.app.core.database import get_db
from backend.app.models.models import (
    User, Item, CollectionRequest, Inspection, HandoverRecord,
    Valuation, Partner
)
from backend.app.api.v1.endpoints.auth import require_collector

router = APIRouter(prefix="/collector", tags=["Collector Operations"])

class StatusUpdateRequest(BaseModel):
    request_id: str
    status: str

class HandoverCreateRequest(BaseModel):
    item_id: str
    partner_id: str
    handover_notes: Optional[str] = "Handover to authorized facility"

@router.get("/assigned-tasks")
def get_assigned_tasks(
    collector: User = Depends(require_collector),
    db: Session = Depends(get_db)
):
    # If admin, can see all tasks, if collector, only their assigned tasks
    query = db.query(CollectionRequest)
    if collector.role == "collector":
        query = query.filter(CollectionRequest.collector_id == collector.id)
    
    tasks = query.order_by(CollectionRequest.requested_at.desc()).all()
    results = []
    for t in tasks:
        item = db.query(Item).filter(Item.id == t.item_id).first()
        customer = db.query(User).filter(User.id == t.customer_id).first()
        valuation = db.query(Valuation).filter(Valuation.item_id == t.item_id).first()
        results.append({
            "request_id": t.id,
            "item_id": t.item_id,
            "item_name": item.item_name if item else "Unknown",
            "item_category": item.item_category if item else "Unknown",
            "item_status": item.status if item else "Unknown",
            "customer_name": customer.full_name if customer else "Unknown",
            "customer_phone": customer.phone if customer else "N/A",
            "pickup_address": t.pickup_address,
            "status": t.status,
            "provisional_amount": float(valuation.provisional_amount) if valuation else None,
            "final_offer_amount": float(valuation.final_offer_amount) if (valuation and valuation.final_offer_amount) else None,
            "requested_at": t.requested_at
        })
    return results

@router.post("/update-status")
def update_task_status(
    payload: StatusUpdateRequest,
    collector: User = Depends(require_collector),
    db: Session = Depends(get_db)
):
    allowed_statuses = ["requested", "assigned", "in_transit", "arrived", "completed", "cancelled"]
    if payload.status not in allowed_statuses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status. Must be one of {allowed_statuses}"
        )
    
    req = db.query(CollectionRequest).filter(CollectionRequest.id == payload.request_id).first()
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    
    if collector.role == "collector" and req.collector_id != collector.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You are not assigned to this task")
    
    req.status = payload.status
    db.commit()
    db.refresh(req)
    return {"success": True, "message": f"Task status updated to {req.status}", "task": req}

@router.get("/partners")
def get_authorized_partners(
    collector: User = Depends(require_collector),
    db: Session = Depends(get_db)
):
    return db.query(Partner).filter(Partner.is_active == True).all()

@router.post("/partner-handover")
def log_partner_handover(
    payload: HandoverCreateRequest,
    collector: User = Depends(require_collector),
    db: Session = Depends(get_db)
):
    item = db.query(Item).filter(Item.id == payload.item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")
    
    partner = db.query(Partner).filter(Partner.id == payload.partner_id).first()
    if not partner:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Partner not found")
    
    handover = HandoverRecord(
        item_id=item.id,
        partner_id=partner.id,
        collector_id=collector.id,
        handover_notes=payload.handover_notes,
        transfer_status="in_transfer"
    )
    db.add(handover)
    db.commit()
    db.refresh(handover)
    return {
        "success": True,
        "message": f"Handover recorded to partner {partner.partner_name}",
        "handover_id": handover.id,
        "transfer_status": handover.transfer_status
    }
