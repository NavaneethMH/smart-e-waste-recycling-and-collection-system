from datetime import datetime, date, timezone
from typing import List, Optional
import json
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import and_, or_
from sqlalchemy.exc import IntegrityError

from backend.app.core.database import get_db
from backend.app.core.security import get_password_hash, create_access_token
from backend.app.services.turnstile_service import require_turnstile
from backend.app.models.models import (
    User, Organization, OrganizationEmployee, OrganizationPricingRule,
    MarketplaceOffer, Item, CollectionRequest, Purchase, Payment, CollectorIncentive
)
from backend.app.schemas.schemas import (
    OrganizationRegister, OrganizationResponse, OrganizationRegisterResponse,
    OrganizationVerificationUpdate, UserResponse,
    OrganizationEmployeeCreate, OrganizationEmployeeResponse,
    OrganizationPricingRuleCreate, OrganizationPricingRuleResponse,
    MarketplaceOfferResponse, CollectorAssignmentRequest, MarkPaymentPaidRequest
)
from backend.app.api.v1.endpoints.auth import (
    get_current_user, require_admin, require_org_admin, require_org_member,
    get_current_org_principal
)

router = APIRouter(prefix="/organizations", tags=["Organization & Marketplace Tenant"])


@router.post(
    "/register",
    response_model=OrganizationRegisterResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_turnstile("org_signup"))],
)
def register_organization(org_in: OrganizationRegister, db: Session = Depends(get_db)):
    """
    Public registration of a recycling/refurbishing organization along with its primary org_admin.
    Initial verification status is 'pending'.
    """
    # 1. Check existing email or reg number
    existing_org = db.query(Organization).filter(
        (Organization.name == org_in.name) |
        (Organization.registration_number == org_in.registration_number) |
        (Organization.contact_email == org_in.contact_email)
    ).first()
    if existing_org:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An organization with this name, registration number, or contact email already exists"
        )

    existing_user = db.query(User).filter(User.email == org_in.contact_email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this admin email already exists"
        )

    # 2. Create organization
    org = Organization(
        name=org_in.name,
        registration_number=org_in.registration_number,
        contact_email=org_in.contact_email,
        phone=org_in.phone,
        address=org_in.address,
        verification_status="pending",
        is_active=True
    )
    db.add(org)
    db.flush()  # Obtain org.id

    # 3. Create org_admin User
    admin_user = User(
        full_name=org_in.admin_full_name,
        email=org_in.contact_email,
        phone=org_in.phone,
        password_hash=get_password_hash(org_in.admin_password),
        role="org_admin",
        is_active=True
    )
    db.add(admin_user)
    db.flush()  # Obtain admin_user.id

    # 4. Bind org_admin to organization strictly 1:1
    employee = OrganizationEmployee(
        organization_id=org.id,
        user_id=admin_user.id,
        employee_code="ORG-ADMIN-01",
        designation="Organization Administrator",
        is_active=True
    )
    db.add(employee)

    db.commit()
    db.refresh(org)
    db.refresh(admin_user)
    response = OrganizationResponse.model_validate(org).model_dump()
    response["user"] = UserResponse.model_validate(admin_user).model_dump()
    response["access_token"] = create_access_token(data={"sub": admin_user.id, "role": admin_user.role})
    return response


@router.get("/me", response_model=OrganizationResponse)
def get_my_organization(
    principal = Depends(get_current_org_principal)
):
    """
    Fetch the authenticated user's organization profile.
    """
    _, organization, _ = principal
    return organization


# ------------------ Admin Verification & Management ------------------

@router.get("/", response_model=List[OrganizationResponse])
def list_organizations_admin(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    """
    Platform admin endpoint: view all organizations.
    """
    return db.query(Organization).order_by(Organization.created_at.desc()).all()


@router.patch("/{organization_id}/verification", response_model=OrganizationResponse)
def update_organization_verification(
    organization_id: str,
    update_in: OrganizationVerificationUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    """
    Platform admin endpoint: verify, suspend, or reactivate an organization.
    """
    org = db.query(Organization).filter(Organization.id == organization_id).first()
    if not org:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found")

    org.verification_status = update_in.verification_status
    if update_in.verification_status == "inactive":
        org.is_active = False
    elif update_in.verification_status in ["verified", "pending"]:
        org.is_active = True

    db.commit()
    db.refresh(org)
    return org


# ------------------ Pricing Rules (Versioned & Tenant-Isolated) ------------------

@router.get("/pricing-rules", response_model=List[OrganizationPricingRuleResponse])
def list_organization_pricing_rules(
    current_user: User = Depends(require_org_admin),
    principal = Depends(get_current_org_principal),
    db: Session = Depends(get_db)
):
    """
    List versioned pricing rules for current tenant organization.
    """
    _, organization, _ = principal
    rules = db.query(OrganizationPricingRule).filter(
        OrganizationPricingRule.organization_id == organization.id
    ).order_by(
        OrganizationPricingRule.item_category,
        OrganizationPricingRule.condition,
        OrganizationPricingRule.version.desc()
    ).all()
    return rules


@router.post("/pricing-rules", response_model=OrganizationPricingRuleResponse, status_code=status.HTTP_201_CREATED)
def create_or_version_pricing_rule(
    rule_in: OrganizationPricingRuleCreate,
    current_user: User = Depends(require_org_admin),
    principal = Depends(get_current_org_principal),
    db: Session = Depends(get_db)
):
    """
    Add or version a pricing rule for the current tenant.
    Auto-increments version and sets effective_to on preceding version.
    """
    _, organization, _ = principal

    if organization.verification_status != "verified":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Organization must be verified by platform admin to manage active pricing rules"
        )

    # Determine highest existing version for category + condition
    latest_rule = db.query(OrganizationPricingRule).filter(
        OrganizationPricingRule.organization_id == organization.id,
        OrganizationPricingRule.item_category == rule_in.item_category,
        OrganizationPricingRule.condition == rule_in.condition
    ).order_by(OrganizationPricingRule.version.desc()).first()

    today = date.today()
    eff_from = datetime.strptime(rule_in.effective_from, "%Y-%m-%d").date() if rule_in.effective_from else today

    next_version = 1
    if latest_rule:
        next_version = latest_rule.version + 1
        # Close out previous version
        latest_rule.is_active = False
        latest_rule.effective_to = eff_from

    new_rule = OrganizationPricingRule(
        organization_id=organization.id,
        item_category=rule_in.item_category,
        condition=rule_in.condition,
        base_rate=rule_in.base_rate,
        rate_unit=rule_in.rate_unit,
        version=next_version,
        margin_percentage=rule_in.margin_percentage,
        effective_from=eff_from,
        effective_to=None,
        is_active=True
    )
    db.add(new_rule)
    db.commit()
    db.refresh(new_rule)
    return new_rule


# ------------------ Employee & Collector Management ------------------

@router.get("/employees", response_model=List[OrganizationEmployeeResponse])
def list_organization_employees(
    current_user: User = Depends(require_org_admin),
    principal = Depends(get_current_org_principal),
    db: Session = Depends(get_db)
):
    """
    List all collectors/employees strictly belonging to current tenant.
    """
    _, organization, _ = principal
    employees = db.query(OrganizationEmployee).filter(
        OrganizationEmployee.organization_id == organization.id
    ).all()
    return employees


@router.post("/employees", response_model=OrganizationEmployeeResponse, status_code=status.HTTP_201_CREATED)
def add_organization_employee(
    emp_in: OrganizationEmployeeCreate,
    current_user: User = Depends(require_org_admin),
    principal = Depends(get_current_org_principal),
    db: Session = Depends(get_db)
):
    """
    Org Admin registers a new field collector or employee under their organization.
    Enforces strict 1:1 user-to-organization membership.
    """
    _, organization, _ = principal

    existing_user = db.query(User).filter(User.email == emp_in.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this email already exists"
        )

    # 1. Create Collector User
    collector_user = User(
        full_name=emp_in.full_name,
        email=emp_in.email,
        phone=emp_in.phone,
        password_hash=get_password_hash(emp_in.password),
        role="collector",
        is_active=True
    )
    db.add(collector_user)
    db.flush()

    # 2. Strict 1:1 Membership Binding
    emp = OrganizationEmployee(
        organization_id=organization.id,
        user_id=collector_user.id,
        employee_code=emp_in.employee_code,
        designation=emp_in.designation or "Collector",
        is_active=True
    )
    db.add(emp)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Failed to bind employee: user already bound to another organization"
        )

    db.refresh(emp)
    return emp


# ------------------ Marketplace Offers & Quotations ------------------

@router.get("/offers", response_model=List[MarketplaceOfferResponse])
def list_organization_offers(
    current_user: User = Depends(require_org_admin),
    principal = Depends(get_current_org_principal),
    db: Session = Depends(get_db)
):
    """
    List all offers generated or issued by the authenticated tenant organization.
    """
    _, organization, _ = principal
    offers = db.query(MarketplaceOffer).filter(
        MarketplaceOffer.organization_id == organization.id
    ).order_by(MarketplaceOffer.created_at.desc()).all()

    results = []
    for off in offers:
        data = MarketplaceOfferResponse.model_validate(off).model_dump()
        item = off.item
        data.update(
            organization_name=organization.name,
            item_name=item.item_name if item else None,
            item_category=item.item_category if item else None,
            item_status=item.status if item else None,
            rate_unit=off.pricing_rule.rate_unit if off.pricing_rule else None,
        )
        # Collection / purchase details only for the contract this organization won
        if off.offer_status == "selected" and item:
            req = db.query(CollectionRequest).filter(
                CollectionRequest.item_id == item.id,
                CollectionRequest.organization_id == organization.id,
                CollectionRequest.status != "cancelled"
            ).order_by(CollectionRequest.requested_at.desc()).first()
            if req:
                data.update(
                    collection_request_id=req.id,
                    collection_status=req.status,
                    pickup_address=req.pickup_address,
                    collector_id=req.collector_id,
                    collector_name=req.collector.full_name if req.collector else None,
                )
            if item.purchase and item.purchase.purchase_status == "completed":
                data["final_offer_amount"] = float(item.purchase.agreed_amount)
        results.append(data)
    return results


@router.post("/assign-collector")
def assign_collector_to_collection_request(
    assignment: CollectorAssignmentRequest,
    current_user: User = Depends(require_org_admin),
    principal = Depends(get_current_org_principal),
    db: Session = Depends(get_db)
):
    """
    Assign an internal organization collector to a won/scheduled collection request.
    Verifies that:
    1. The collection request belongs to the current tenant organization (won via selected offer).
    2. The assigned collector belongs strictly to the current organization.
    """
    _, organization, _ = principal

    # Verify collector belongs to this organization
    membership = db.query(OrganizationEmployee).filter(
        OrganizationEmployee.organization_id == organization.id,
        OrganizationEmployee.user_id == assignment.collector_user_id,
        OrganizationEmployee.is_active == True
    ).first()

    if not membership:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="The specified collector does not belong to your organization"
        )

    # Verify collection request belongs to this organization
    req = db.query(CollectionRequest).filter(
        CollectionRequest.id == assignment.collection_request_id,
        CollectionRequest.organization_id == organization.id
    ).first()

    if not req:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Collection request not found or not assigned to your organization"
        )
    if req.status not in ("requested", "assigned"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Collector can no longer be changed (pickup status: '{req.status}')"
        )

    req.collector_id = assignment.collector_user_id
    req.status = "assigned"
    db.commit()
    db.refresh(req)

    return {
        "success": True,
        "collection_request_id": req.id,
        "collector_id": req.collector_id,
        "status": req.status
    }


# ------------------ Payouts: customer payments & collector incentives ------------------

def _purchases_of(db: Session, organization_id: str):
    """Purchases bought by this organization. Older purchases have no organization_id,
    so they are matched through the organization the customer chose for the item."""
    return db.query(Purchase).join(Item, Item.id == Purchase.item_id).filter(
        or_(
            Purchase.organization_id == organization_id,
            and_(Purchase.organization_id.is_(None), Item.selected_organization_id == organization_id),
        )
    )


def _active_payment(purchase: Purchase) -> Optional[Payment]:
    return next((p for p in purchase.payments if p.payment_status != "failed"), None)


def _payment_summary(purchase: Purchase, payment: Optional[Payment]) -> dict:
    item = purchase.item
    return {
        "purchase_id": purchase.id,
        "payment_id": payment.id if payment else None,
        "item_id": purchase.item_id,
        "item_name": item.item_name if item else None,
        "customer_name": item.customer.full_name if item and item.customer else None,
        "amount": float(payment.amount if payment else purchase.agreed_amount),
        "payment_status": payment.payment_status if payment else "pending",
        "payment_method": payment.payment_method if payment else None,
        "transaction_reference": payment.transaction_reference if payment else None,
        "paid_at": payment.paid_at if payment else None,
        "accepted_at": purchase.completed_at,
    }


@router.get("/payouts")
def list_organization_payouts(
    current_user: User = Depends(require_org_admin),
    principal = Depends(get_current_org_principal),
    db: Session = Depends(get_db)
):
    """
    What this organization owes: payments to customers for items it bought,
    and incentives to its collectors for pickups that ended in a sale.
    """
    _, organization, _ = principal

    purchases = _purchases_of(db, organization.id).filter(
        Purchase.purchase_status == "completed"
    ).order_by(Purchase.completed_at.desc()).all()
    payments = [_payment_summary(p, _active_payment(p)) for p in purchases]

    rows = db.query(CollectorIncentive, CollectionRequest).join(
        CollectionRequest, CollectionRequest.id == CollectorIncentive.collection_request_id
    ).filter(
        CollectionRequest.organization_id == organization.id
    ).order_by(CollectorIncentive.recorded_at.desc()).all()
    incentives = [
        {
            "incentive_id": inc.id,
            "collector_id": inc.collector_id,
            "collector_name": req.collector.full_name if req.collector else None,
            "item_id": req.item_id,
            "item_name": req.item.item_name if req.item else None,
            "amount": float(inc.incentive_amount),
            "incentive_status": inc.incentive_status,
            "recorded_at": inc.recorded_at,
        }
        for inc, req in rows
    ]
    return {"payments": payments, "incentives": incentives}


@router.post("/purchases/{purchase_id}/mark-paid")
def mark_customer_payment_paid(
    purchase_id: str,
    body: MarkPaymentPaidRequest,
    current_user: User = Depends(require_org_admin),
    principal = Depends(get_current_org_principal),
    db: Session = Depends(get_db)
):
    """
    Record that the organization has paid the customer for an item it bought.
    The platform does not move money; this records a payment made outside it.
    """
    _, organization, _ = principal
    purchase = _purchases_of(db, organization.id).filter(Purchase.id == purchase_id).first()
    if not purchase:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Purchase not found for your organization")
    if purchase.purchase_status != "completed":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Only an accepted purchase can be paid")

    payment = _active_payment(purchase)
    if payment and payment.payment_status == "completed":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This payment is already marked as paid")
    if payment is None:
        # Purchases accepted before payments were recorded have no payment row yet
        payment = Payment(purchase_id=purchase.id, amount=purchase.agreed_amount)
        db.add(payment)

    purchase.organization_id = organization.id  # fills it in on older purchases
    reference = (body.transaction_reference or "").strip() or None
    payment.payment_method = body.payment_method
    payment.transaction_reference = reference
    payment.payment_status = "completed"
    payment.paid_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(payment)
    return _payment_summary(purchase, payment)


@router.post("/incentives/{incentive_id}/mark-paid")
def mark_collector_incentive_paid(
    incentive_id: str,
    current_user: User = Depends(require_org_admin),
    principal = Depends(get_current_org_principal),
    db: Session = Depends(get_db)
):
    """Record that the organization has paid a collector their pickup incentive."""
    _, organization, _ = principal
    row = db.query(CollectorIncentive, CollectionRequest).join(
        CollectionRequest, CollectionRequest.id == CollectorIncentive.collection_request_id
    ).filter(
        CollectorIncentive.id == incentive_id,
        CollectionRequest.organization_id == organization.id
    ).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incentive not found for your organization")
    incentive, _ = row
    if incentive.incentive_status == "paid":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This incentive is already marked as paid")

    incentive.incentive_status = "paid"
    db.commit()
    return {
        "incentive_id": incentive.id,
        "collector_id": incentive.collector_id,
        "amount": float(incentive.incentive_amount),
        "incentive_status": incentive.incentive_status,
    }
