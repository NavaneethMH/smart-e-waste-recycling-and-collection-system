from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from backend.app.core.database import get_db
from backend.app.models.models import (
    User, Item, CollectionRequest, Inspection, HandoverRecord,
    Valuation, Partner, MarketplaceOffer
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

ALL_STATUSES = {"requested", "assigned", "in_transit", "arrived", "completed", "cancelled"}
COLLECTOR_TRANSITIONS = {
    "assigned": {"in_transit", "arrived"},
    "in_transit": {"arrived"},
}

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
        valuation = db.query(Valuation).filter(
            Valuation.item_id == t.item_id
        ).order_by(Valuation.created_at.desc()).first()
        offer = db.query(MarketplaceOffer).filter(
            MarketplaceOffer.item_id == t.item_id,
            MarketplaceOffer.offer_status == "selected"
        ).first()
        rule = offer.pricing_rule if offer else None
        handover = db.query(HandoverRecord).filter(HandoverRecord.item_id == t.item_id).first()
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
            "quantity": item.quantity if item else None,
            "weight_kg": float(item.weight) if (item and item.weight is not None) else None,
            "rate_unit": rule.rate_unit if rule else "per_item",
            # The customer agreed to the selected organisation offer, not the platform reference price
            "provisional_amount": float(offer.provisional_amount) if offer else (
                float(valuation.provisional_amount) if valuation else None),
            "reference_amount": float(valuation.provisional_amount) if valuation else None,
            "final_offer_amount": float(valuation.final_offer_amount) if (valuation and valuation.final_offer_amount is not None) else None,
            "requested_at": t.requested_at,
            "handover_status": handover.transfer_status if handover else None,
        })
    return results

@router.post("/update-status")
def update_task_status(
    payload: StatusUpdateRequest,
    collector: User = Depends(require_collector),
    db: Session = Depends(get_db)
):
    req = db.query(CollectionRequest).filter(CollectionRequest.id == payload.request_id).first()
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")

    if collector.role == "collector" and req.collector_id != collector.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You are not assigned to this task")

    # Field staff may only move a pickup forward; completion/cancellation follow the customer's decision
    if payload.status not in COLLECTOR_TRANSITIONS.get(req.status, set()) and collector.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot change a pickup from '{req.status}' to '{payload.status}'"
        )
    if collector.role == "admin" and payload.status not in ALL_STATUSES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid status. Must be one of {sorted(ALL_STATUSES)}")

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

    if collector.role == "collector":
        assigned = db.query(CollectionRequest).filter(
            CollectionRequest.item_id == item.id,
            CollectionRequest.collector_id == collector.id,
            CollectionRequest.status != "cancelled"
        ).first()
        if not assigned:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You are not assigned to this item")

    # Only purchased (customer-approved) items may be handed over, and only once
    if item.status != "completed":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only completed purchases can be handed over (current status: '{item.status}')"
        )
    if db.query(HandoverRecord).filter(HandoverRecord.item_id == item.id).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A handover has already been recorded for this item")

    partner =db.query(Partner).filter(Partner.id == payload.partner_id, Partner.is_active == True).first()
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
