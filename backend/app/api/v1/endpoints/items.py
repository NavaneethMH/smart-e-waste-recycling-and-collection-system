import os
import shutil
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.orm import Session
from backend.app.core.database import get_db
from backend.app.core.config import settings
from backend.app.models.models import (
    Item, ItemImage, AIAssessment, Valuation, CollectionRequest,
    Inspection, Purchase, HandoverRecord, User,
    MarketplaceOffer, Organization
)
from backend.app.schemas.schemas import (
    ItemCreate, ItemResponse, MarketplaceOfferResponse,
    CustomerMarketplaceOfferResponse, OfferSelectionRequest
)
from backend.app.api.v1.endpoints.auth import get_current_user
from backend.app.services.valuation_service import calculate_provisional_valuation, seed_default_pricing_rules
from backend.app.services.marketplace_valuation_service import generate_marketplace_offers
from ml.inference import EWasteInferencePipeline
from backend.app.services.shadow_inference_service import shadow_inference_service

router = APIRouter(prefix="/items", tags=["E-Waste Workflow"])

# Initialize ML inference pipeline
inference_pipeline = EWasteInferencePipeline(
    weights_path=settings.MODEL_WEIGHTS_PATH,
    confidence_threshold=settings.CONFIDENCE_THRESHOLD
)

@router.post("/", response_model=ItemResponse, status_code=status.HTTP_201_CREATED)
def submit_item(
    item_in: ItemCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    new_item = Item(
        customer_id=current_user.id,
        item_category=item_in.item_category,
        item_name=item_in.item_name,
        brand=item_in.brand,
        model=item_in.model,
        description=item_in.description,
        weight=item_in.weight,
        quantity=item_in.quantity,
        status="submitted"
    )
    db.add(new_item)
    db.commit()
    db.refresh(new_item)
    return new_item

@router.get("/", response_model=List[ItemResponse])
def list_items(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user.role in ["admin", "collector"]:
        items = db.query(Item).all()
    else:
        items = db.query(Item).filter(Item.customer_id == current_user.id).all()
    return items

@router.get("/{item_id}")
def get_item_workflow_detail(
    item_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")
    if current_user.role not in ["admin", "collector", "partner"] and item.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    # Fetch related workflow records
    images = db.query(ItemImage).filter(ItemImage.item_id == item.id).all()
    assessment = db.query(AIAssessment).filter(AIAssessment.item_id == item.id).order_by(AIAssessment.assessed_at.desc()).first()
    valuation = db.query(Valuation).filter(Valuation.item_id == item.id).order_by(Valuation.created_at.desc()).first()
    collection = db.query(CollectionRequest).filter(CollectionRequest.item_id == item.id).first()
    inspection = db.query(Inspection).filter(Inspection.item_id == item.id).first()
    purchase = db.query(Purchase).filter(Purchase.item_id == item.id).first()

    return {
        "item": item,
        "images": images,
        "assessment": assessment,
        "valuation": valuation,
        "collection_request": collection,
        "inspection": inspection,
        "purchase": purchase
    }

@router.post("/{item_id}/upload-and-assess")
def upload_and_assess_images(
    item_id: str,
    background_tasks: BackgroundTasks,
    files: List[UploadFile] = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")
    if item.customer_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    upload_dir = Path(settings.UPLOAD_DIR) / item_id
    upload_dir.mkdir(parents=True, exist_ok=True)

    angles = ["front", "rear", "side", "closeup"]
    saved_paths = []
    for idx, file in enumerate(files):
        save_path = upload_dir / f"view_{idx}_{file.filename}"
        with open(save_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        v_type = angles[idx] if idx < len(angles) else "general"
        img_record = ItemImage(
            item_id=item.id,
            storage_key=str(save_path),
            view_type=v_type,
            mime_type=file.content_type or "image/jpeg",
            file_size=save_path.stat().st_size
        )
        db.add(img_record)
        saved_paths.append(str(save_path))

    db.commit()

    # Seed pricing rules if needed
    seed_default_pricing_rules(db)

    # Run AI inference on multi-angle photos with quality and semantic content validation
    ml_result = inference_pipeline.assess_multi_angle_item(saved_paths)

    # Strict Backend Enforcement: If images are rejected as unrelated or non-electronic,
    # block valuation pipeline and return rejection response immediately.
    if ml_result.get("validation_outcome") == "REJECTED":
        item.status = "rejected"
        db.commit()
        return {
            "success": False,
            "validation_outcome": "REJECTED",
            "message": "Submission rejected: Uploaded images contain non-electronic, unrelated, or unreadable content.",
            "rejection_reasons": ml_result.get("rejection_reasons", ["Unrelated non-electronic content detected"]),
            "individual_view_assessments": ml_result.get("individual_view_assessments", []),
            "assessment": None,
            "valuation": None
        }

    # If valid or review required, record assessment
    if settings.SHADOW_MODEL_ENABLED:
        background_tasks.add_task(
            shadow_inference_service.run_shadow_inference,
            item_id=item.id,
            image_paths=list(saved_paths),
        )

    predicted_cat = ml_result.get("predicted_category", item.item_category)
    ai_conf = ml_result.get("confidence_score", 0.0)
    manual_review = ml_result.get("manual_review_required", False)

    # Customer-declared or unclassified category safeguard:
    # 1. If declared category differs from AI predicted category -> flag discrepancy & manual review.
    # 2. If no declared category exists and model confidence is below strict acceptance or unverified -> flag manual review.
    discrepancy_note = ""
    if item.item_category and predicted_cat != item.item_category:
        manual_review = True
        discrepancy_note = f" Category discrepancy flagged: declared '{item.item_category}' vs AI predicted '{predicted_cat}' (confidence: {ai_conf:.4f}). Manual verification required."
    elif not item.item_category:
        manual_review = True
        discrepancy_note = " No customer category declared. Automatic physical verification required before binding commercial valuation."

    assessment = AIAssessment(
        item_id=item.id,
        predicted_category=predicted_cat,
        visible_condition=ml_result.get("visible_condition", "mild"),
        confidence_score=ai_conf,
        manual_review_required=manual_review,
        review_notes=f"AI inference on {len(saved_paths)} images. Outcome: {ml_result.get('validation_outcome', 'ACCEPTED')}.{discrepancy_note}"
    )
    db.add(assessment)
    item.status = "assessed"
    db.commit()
    db.refresh(assessment)

    # Compute transparent provisional platform baseline valuation only for non-rejected items
    valuation = calculate_provisional_valuation(db, item, assessment)

    # Generate multi-organization provisional commercial marketplace offers
    offers = generate_marketplace_offers(db, item, assessment)

    offer_responses = [
        CustomerMarketplaceOfferResponse(
            id=off.id,
            item_id=off.item_id,
            organization_id=off.organization_id,
            organization_name=off.organization.name if off.organization else None,
            organization_verification_status=off.organization.verification_status if off.organization else "verified",
            provisional_amount=float(off.provisional_amount),
            offer_status=off.offer_status,
            created_at=off.created_at,
            is_conditional_estimate=bool(assessment.manual_review_required),
            manual_review_required=bool(assessment.manual_review_required),
            inspection_notice="Provisional commercial offer subject to physical inspection and mutual customer agreement."
        )
        for off in offers
    ]

    ref_val_dict = {
        "id": valuation.id,
        "item_id": valuation.item_id,
        "provisional_amount": float(valuation.provisional_amount),
        "valuation_status": valuation.valuation_status,
        "source_reference": "Platform Reference Valuation",
        "valuation_notes": valuation.valuation_notes
    }

    return {
        "success": True,
        "validation_outcome": ml_result.get("validation_outcome", "ACCEPTED"),
        "message": "Images uploaded, AI assessment completed, and provisional offers generated.",
        "assessment": {
            "id": assessment.id,
            "predicted_category": assessment.predicted_category,
            "visible_condition": assessment.visible_condition,
            "confidence_score": float(assessment.confidence_score),
            "manual_review_required": bool(assessment.manual_review_required),
            "review_notes": assessment.review_notes
        },
        "reference_valuation": ref_val_dict,
        "valuation": ref_val_dict,  # Backward compatibility for existing clients and tests
        "marketplace_offers": offer_responses
    }

@router.post("/{item_id}/schedule-collection")
def schedule_collection(
    item_id: str,
    pickup_address: str = Form(...),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")
    if item.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    req = CollectionRequest(
        item_id=item.id,
        customer_id=current_user.id,
        organization_id=item.selected_organization_id,
        pickup_address=pickup_address,
        latitude=latitude,
        longitude=longitude,
        status="requested"
    )
    item.status = "collection_scheduled"
    db.add(req)
    db.commit()
    db.refresh(req)
    return {"success": True, "collection_request": req}

@router.post("/{item_id}/inspect-and-finalize")
def record_inspection_and_final_offer(
    item_id: str,
    inspected_condition: str = Form(...),
    final_amount: float = Form(...),
    findings: str = Form(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user.role not in ["admin", "collector"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only authorized collectors/admins can inspect")

    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")

    inspection = Inspection(
        item_id=item.id,
        inspector_id=current_user.id,
        inspection_findings=findings,
        inspected_condition=inspected_condition
    )
    db.add(inspection)

    # Update valuation with final offer amount
    valuation = db.query(Valuation).filter(Valuation.item_id == item.id).first()
    if valuation:
        valuation.final_offer_amount = final_amount
        valuation.valuation_status = "finalized"
        db.commit()
        db.refresh(valuation)

    item.status = "inspected"
    db.commit()
    db.refresh(inspection)
    return {
        "success": True,
        "inspection": {
            "id": inspection.id,
            "item_id": inspection.item_id,
            "inspected_condition": inspection.inspected_condition,
            "inspection_findings": inspection.inspection_findings
        },
        "valuation": {
            "id": valuation.id if valuation else None,
            "provisional_amount": float(valuation.provisional_amount) if valuation else None,
            "final_offer_amount": float(valuation.final_offer_amount) if valuation and valuation.final_offer_amount else None,
            "valuation_status": valuation.valuation_status if valuation else None
        }
    }

@router.post("/{item_id}/customer-decision")
def customer_decision(
    item_id: str,
    approved: bool = Form(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")
    if item.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    valuation = db.query(Valuation).filter(Valuation.item_id == item.id).first()
    if not valuation:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No valuation found for item")

    # Guard against premature final purchase: A conditional/provisional offer
    # cannot be finalized as a purchase before physical inspection is completed.
    if item.status != "inspected" and valuation.final_offer_amount is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot complete final purchase before physical inspection. Schedule collection for doorstep inspection."
        )

    final_price = valuation.final_offer_amount or valuation.provisional_amount

    purchase = Purchase(
        item_id=item.id,
        agreed_amount=final_price,
        customer_approval_status="approved" if approved else "declined",
        purchase_status="completed" if approved else "cancelled"
    )
    item.status = "completed" if approved else "cancelled"
    db.add(purchase)
    db.commit()
    db.refresh(purchase)
    return {
        "success": True,
        "purchase": {
            "id": purchase.id,
            "item_id": purchase.item_id,
            "agreed_amount": float(purchase.agreed_amount),
            "customer_approval_status": purchase.customer_approval_status,
            "purchase_status": purchase.purchase_status
        }
    }


# ==================== Phase 2 Marketplace Offer Endpoints ====================

@router.get("/{item_id}/offers", response_model=List[CustomerMarketplaceOfferResponse])
def get_item_offers(
    item_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Customer views all marketplace offers generated for their assessed item.
    Enforces authorization: Customer can only view offers for their own item (admins permitted).
    Confidentiality: Internal pricing rules, margins, and calculation breakdowns are strictly redacted.
    """
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")

    if current_user.role != "admin" and item.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    offers = db.query(MarketplaceOffer).filter(MarketplaceOffer.item_id == item_id).all()
    results = []
    for off in offers:
        org_name = off.organization.name if off.organization else None
        org_status = off.organization.verification_status if off.organization else "verified"
        results.append(
            CustomerMarketplaceOfferResponse(
                id=off.id,
                item_id=off.item_id,
                organization_id=off.organization_id,
                organization_name=org_name,
                organization_verification_status=org_status,
                provisional_amount=float(off.provisional_amount),
                offer_status=off.offer_status,
                created_at=off.created_at,
                is_conditional_estimate=bool(off.assessment.manual_review_required) if off.assessment else False,
                manual_review_required=bool(off.assessment.manual_review_required) if off.assessment else False,
                inspection_notice="Provisional commercial offer subject to physical inspection and mutual customer agreement."
            )
        )
    return results


@router.post("/{item_id}/select-offer")
def select_marketplace_offer(
    item_id: str,
    selection: OfferSelectionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Customer transactionally selects an organization offer for their e-waste item.
    1. Validates that the item belongs to the customer.
    2. Validates that the selected offer exists, belongs to the item, and is in 'issued' status.
    3. Transactionally updates:
       - selected offer -> 'selected'
       - all competing offers for this item -> 'rejected'
       - Item.selected_organization_id -> offer.organization_id
       - Item.status -> 'offer_selected'
    """
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")

    if item.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    offer = db.query(MarketplaceOffer).filter(
        MarketplaceOffer.id == selection.offer_id,
        MarketplaceOffer.item_id == item_id
    ).first()

    if not offer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Marketplace offer not found for this item")

    if offer.offer_status != "issued":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot select offer in status '{offer.offer_status}'"
        )

    # Begin transactional update
    offer.offer_status = "selected"
    item.selected_organization_id = offer.organization_id
    item.status = "offer_selected"

    # Mark all competing offers as rejected
    competing_offers = db.query(MarketplaceOffer).filter(
        MarketplaceOffer.item_id == item_id,
        MarketplaceOffer.id != offer.id
    ).all()

    for comp in competing_offers:
        if comp.offer_status == "issued":
            comp.offer_status = "rejected"

    db.commit()
    db.refresh(offer)
    db.refresh(item)

    return {
        "success": True,
        "message": "Marketplace offer selected successfully",
        "selected_offer_id": offer.id,
        "organization_id": offer.organization_id,
        "item_status": item.status
    }

