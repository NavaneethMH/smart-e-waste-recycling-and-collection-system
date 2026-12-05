import re
from datetime import datetime, timezone
import logging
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
    MarketplaceOffer, Organization, Payment, CollectorIncentive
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

logger = logging.getLogger(__name__)

# Initialize ML inference pipeline. If the weights are missing or incompatible the
# rest of the API keeps working, but AI assessment is refused (HTTP 503) instead of
# running an untrained model.
inference_pipeline: Optional[EWasteInferencePipeline] = None
inference_pipeline_error: Optional[str] = None
try:
    inference_pipeline = EWasteInferencePipeline(
        weights_path=settings.MODEL_WEIGHTS_PATH,
        confidence_threshold=settings.CONFIDENCE_THRESHOLD
    )
except Exception as exc:  # FileNotFoundError, state_dict mismatch, corrupt file
    inference_pipeline_error = str(exc)
    logger.error("AI assessment disabled: %s", exc)

# Item lifecycle states in which each step is allowed
MAX_UPLOAD_FILES = 6
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
ASSESSABLE_STATUSES = {"submitted", "assessed", "rejected"}
SCHEDULABLE_STATUSES = {"assessed", "offer_selected"}


def _active_collection_request(db: Session, item_id: str) -> Optional[CollectionRequest]:
    return db.query(CollectionRequest).filter(
        CollectionRequest.item_id == item_id,
        CollectionRequest.status != "cancelled"
    ).order_by(CollectionRequest.requested_at.desc()).first()


def _is_assigned_collector(db: Session, item_id: str, user_id: str) -> bool:
    return db.query(CollectionRequest).filter(
        CollectionRequest.item_id == item_id,
        CollectionRequest.collector_id == user_id,
        CollectionRequest.status != "cancelled"
    ).first() is not None


def _latest_valuation(db: Session, item_id: str) -> Optional[Valuation]:
    return db.query(Valuation).filter(
        Valuation.item_id == item_id
    ).order_by(Valuation.created_at.desc()).first()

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
    if current_user.role == "admin":
        items = db.query(Item).all()
    elif current_user.role == "collector":
        # Collectors only see items they are assigned to collect
        items = db.query(Item).join(
            CollectionRequest, CollectionRequest.item_id == Item.id
        ).filter(
            CollectionRequest.collector_id == current_user.id,
            CollectionRequest.status != "cancelled"
        ).distinct().all()
    else:
        items = db.query(Item).filter(Item.customer_id == current_user.id).all()

    results = []
    for item in items:
        data = ItemResponse.model_validate(item).model_dump()
        payment = _item_payment(db, item.id)
        handover = db.query(HandoverRecord).filter(
            HandoverRecord.item_id == item.id
        ).order_by(HandoverRecord.handed_over_at.desc()).first()
        data["payment_status"] = payment.payment_status if payment else None
        data["handover_status"] = handover.transfer_status if handover else None
        results.append(data)
    return results


def _item_payment(db: Session, item_id: str) -> Optional[Payment]:
    """The item's current payment (a failed attempt is ignored), if it has one."""
    return db.query(Payment).join(Purchase, Purchase.id == Payment.purchase_id).filter(
        Purchase.item_id == item_id,
        Payment.payment_status != "failed"
    ).first()

@router.get("/{item_id}")
def get_item_workflow_detail(
    item_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")
    is_owner = item.customer_id == current_user.id
    is_assigned = current_user.role == "collector" and _is_assigned_collector(db, item.id, current_user.id)
    if current_user.role != "admin" and not is_owner and not is_assigned:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    # Fetch related workflow records
    images = db.query(ItemImage).filter(ItemImage.item_id == item.id).all()
    assessment = db.query(AIAssessment).filter(AIAssessment.item_id == item.id).order_by(AIAssessment.assessed_at.desc()).first()
    valuation = _latest_valuation(db, item.id)
    collection = db.query(CollectionRequest).filter(CollectionRequest.item_id == item.id).order_by(CollectionRequest.requested_at.desc()).first()
    inspection = db.query(Inspection).filter(Inspection.item_id == item.id).first()
    purchase = db.query(Purchase).filter(Purchase.item_id == item.id).first()
    payment = _item_payment(db, item.id)
    handover = db.query(HandoverRecord).filter(HandoverRecord.item_id == item.id).order_by(HandoverRecord.handed_over_at.desc()).first()

    return {
        "item": item,
        "images": images,
        "assessment": assessment,
        "valuation": valuation,
        "collection_request": collection,
        "inspection": inspection,
        "purchase": purchase,
        "payment": {
            "amount": float(payment.amount),
            "payment_status": payment.payment_status,
            "payment_method": payment.payment_method,
            "transaction_reference": payment.transaction_reference,
            "paid_at": payment.paid_at,
        } if payment else None,
        "handover": {
            "transfer_status": handover.transfer_status,
            "handed_over_at": handover.handed_over_at,
            "received_at": handover.received_at,
        } if handover else None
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
    if item.status not in ASSESSABLE_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Item can no longer be re-assessed (current status: '{item.status}')"
        )
    if inference_pipeline is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI assessment is unavailable: model weights are not loaded"
        )

    if not files or len(files) > MAX_UPLOAD_FILES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Upload between 1 and {MAX_UPLOAD_FILES} images"
        )
    for file in files:
        if not (file.content_type or "").startswith("image/"):
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail=f"'{file.filename}' is not an image"
            )
        file.file.seek(0, 2)
        size = file.file.tell()
        file.file.seek(0)
        if size > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"'{file.filename}' is larger than {MAX_UPLOAD_BYTES // (1024 * 1024)} MB"
            )

    upload_dir = Path(settings.UPLOAD_DIR) / item_id
    upload_dir.mkdir(parents=True, exist_ok=True)

    angles = ["front", "rear", "side", "closeup"]
    saved_paths = []
    for idx, file in enumerate(files):
        # Never trust the client's filename as a path (e.g. "../../x")
        safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", Path(file.filename or "image").name)[:80] or "image"
        save_path = upload_dir / f"view_{idx}_{safe_name}"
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
    if item.status not in SCHEDULABLE_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Collection can only be scheduled after a successful assessment (current status: '{item.status}')"
        )
    if item.status == "assessed":
        has_open_offers = db.query(MarketplaceOffer).filter(
            MarketplaceOffer.item_id == item.id,
            MarketplaceOffer.offer_status == "issued"
        ).first() is not None
        if has_open_offers:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Select one of the marketplace offers before scheduling collection"
            )
    if _active_collection_request(db, item.id):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A collection request already exists for this item"
        )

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
    weight_kg: Optional[float] = Form(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if inspected_condition not in ("good", "mild", "damaged"):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail="inspected_condition must be one of: good, mild, damaged")
    if weight_kg is not None and weight_kg <= 0:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="weight_kg must be greater than 0")
    if current_user.role not in ["admin", "collector"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only authorized collectors/admins can inspect")

    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")
    if current_user.role == "collector" and not _is_assigned_collector(db, item.id, current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You are not assigned to collect this item")
    if item.status != "collection_scheduled":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Item is not awaiting inspection (current status: '{item.status}')"
        )
    valuation = _latest_valuation(db, item.id)
    if not valuation:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No valuation found for item")
    if final_amount < 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Final amount cannot be negative")

    inspection = Inspection(
        item_id=item.id,
        inspector_id=current_user.id,
        inspection_findings=findings,
        inspected_condition=inspected_condition,
        inspected_weight=weight_kg
    )
    db.add(inspection)

    # Update the latest valuation with the final offer amount (single transaction)
    valuation.final_offer_amount = final_amount
    valuation.valuation_status = "finalized"
    item.status = "inspected"
    db.commit()
    db.refresh(valuation)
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

    if item.status in ("completed", "cancelled"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A decision has already been recorded for this item ('{item.status}')"
        )

    # Guard against premature final purchase: A conditional/provisional offer
    # cannot be finalized as a purchase before physical inspection is completed.
    if item.status != "inspected":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot complete final purchase before physical inspection. Schedule collection for doorstep inspection."
        )

    valuation = _latest_valuation(db, item.id)
    if not valuation or valuation.final_offer_amount is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No finalized valuation found for item")

    final_price = valuation.final_offer_amount

    purchase = Purchase(
        item_id=item.id,
        organization_id=item.selected_organization_id,
        agreed_amount=final_price,
        customer_approval_status="approved" if approved else "declined",
        purchase_status="completed" if approved else "cancelled",
        completed_at=datetime.now(timezone.utc) if approved else None
    )
    item.status = "completed" if approved else "cancelled"
    db.add(purchase)
    db.flush()  # gives the purchase its id for the payment

    # Close the pickup that led to this decision
    open_requests = db.query(CollectionRequest).filter(
        CollectionRequest.item_id == item.id,
        CollectionRequest.status.notin_(["completed", "cancelled"])
    ).all()
    for req in open_requests:
        req.status = "completed" if approved else "cancelled"

    payment = None
    incentives = []
    if approved:
        # What the organisation owes the customer. Pending: the app records it,
        # it does not move money.
        payment = Payment(purchase_id=purchase.id, amount=final_price, payment_status="pending")
        db.add(payment)
        # The collector who did the pickup earns the per-pickup incentive
        for req in open_requests:
            if req.collector_id:
                incentive = CollectorIncentive(
                    collector_id=req.collector_id,
                    collection_request_id=req.id,
                    incentive_amount=settings.COLLECTOR_INCENTIVE_PER_PICKUP,
                    incentive_status="pending"
                )
                db.add(incentive)
                incentives.append(incentive)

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
        },
        "payment": {
            "id": payment.id,
            "amount": float(payment.amount),
            "payment_method": payment.payment_method,
            "payment_status": payment.payment_status
        } if payment else None,
        "collector_incentives": [
            {"collector_id": i.collector_id, "incentive_amount": float(i.incentive_amount),
             "incentive_status": i.incentive_status}
            for i in incentives
        ]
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
    org = offer.organization
    if not org or not org.is_active or org.verification_status != "verified":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This organisation is no longer accepting pickups. Please choose another offer."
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

