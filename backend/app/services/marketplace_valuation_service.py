import json
from decimal import Decimal, ROUND_HALF_UP
from datetime import datetime, date, timezone
from typing import List, Optional, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from backend.app.models.models import (
    Item, AIAssessment, Organization, OrganizationPricingRule,
    MarketplaceOffer
)


def compute_provisional_commercial_offer(
    item: Item,
    assessment: AIAssessment,
    rule: OrganizationPricingRule,
    organization: Organization
) -> Tuple[Optional[Decimal], Optional[dict], Optional[str]]:
    """
    Computes a transparent provisional commercial offer for an e-waste item
    given an AI assessment and an eligible organization's active pricing rule.

    Safeguards:
    1. For 'per_item': uses item.quantity (defaults to 1).
    2. For 'per_kg': strictly requires item.weight to be present and positive (> 0).
       Never substitutes item.quantity for missing or invalid weight.
       Returns (None, None, error_reason) if weight is missing for a per_kg rule.
    3. Interprets margin_percentage as an explicit ACQUISITION_PREMIUM_INCREASE.
    4. Records complete calculation inputs, formula, direction, and timestamps.
    """
    base_rate = Decimal(str(rule.base_rate))
    margin_pct = Decimal(str(rule.margin_percentage or 0))

    # Margin multiplier: base_rate * (1 + margin_pct / 100)
    multiplier = Decimal("1.00") + (margin_pct / Decimal("100.00"))
    unit_offer = (base_rate * multiplier).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    rate_unit = rule.rate_unit or "per_item"

    if rate_unit == "per_kg":
        if item.weight is None or Decimal(str(item.weight)) <= Decimal("0.00"):
            return None, None, f"Organization {organization.name} requires weight for per_kg pricing, but item weight is missing or invalid."
        quantity_factor = Decimal(str(item.weight))
        formula_applied = "base_rate * (1 + margin_percentage/100) * weight_kg"
    else:  # per_item
        qty = item.quantity if (item.quantity is not None and item.quantity > 0) else 1
        quantity_factor = Decimal(str(qty))
        formula_applied = "base_rate * (1 + margin_percentage/100) * quantity"

    total_provisional = (unit_offer * quantity_factor).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    breakdown = {
        "organization_id": organization.id,
        "organization_name": organization.name,
        "pricing_rule_id": rule.id,
        "pricing_rule_version": rule.version,
        "pricing_rule_effective_from": str(rule.effective_from),
        "predicted_category": assessment.predicted_category,
        "visible_condition": assessment.visible_condition,
        "ai_confidence_score": float(assessment.confidence_score),
        "manual_review_required": bool(assessment.manual_review_required),
        "offer_classification": "provisional_commercial_offer",
        "legal_notice": "Provisional estimate subject to doorstep physical inspection and customer agreement.",
        "pricing_inputs": {
            "base_rate": float(base_rate),
            "rate_unit": rate_unit,
            "margin_percentage": float(margin_pct),
            "adjustment_direction": "ACQUISITION_PREMIUM_INCREASE",
            "quantity": int(item.quantity or 1),
            "weight_kg": float(item.weight) if item.weight is not None else None
        },
        "formula_applied": formula_applied,
        "unit_offer_amount": float(unit_offer),
        "computed_provisional_amount": float(total_provisional),
        "generated_at": datetime.now(timezone.utc).isoformat()
    }

    return total_provisional, breakdown, None


def generate_marketplace_offers(
    db: Session,
    item: Item,
    assessment: AIAssessment
) -> List[MarketplaceOffer]:
    """
    Evaluates verified organizations and idempotently generates provisional commercial
    marketplace offers for an e-waste item based on its AI assessment.

    Guarantees:
    1. Offers are generated ONLY for active organizations with verification_status == 'verified'.
    2. Organizations with 'pending', 'suspended', or 'inactive' status are strictly excluded.
    3. Concurrency-safe idempotency: Active 'issued' offers for the same (item_id, organization_id)
       are either reused if inputs match, or transitioned to 'withdrawn' before generating a new offer.
       A partial unique index at DB level strictly forbids duplicate 'issued' offers per (item_id, organization_id).
    4. Never substitutes quantity for weight in 'per_kg' pricing rules.
    5. Returns an ordered list of generated/active MarketplaceOffer objects.
    """
    today = date.today()

    # 1. Query all verified and active organizations
    eligible_orgs = db.query(Organization).filter(
        Organization.is_active == True,
        Organization.verification_status == "verified"
    ).all()

    if not eligible_orgs:
        return []

    org_ids = [org.id for org in eligible_orgs]

    # 2. Query active pricing rules matching predicted category and visible condition
    active_rules = db.query(OrganizationPricingRule).filter(
        OrganizationPricingRule.organization_id.in_(org_ids),
        OrganizationPricingRule.item_category == assessment.predicted_category,
        OrganizationPricingRule.condition == assessment.visible_condition,
        OrganizationPricingRule.is_active == True,
        OrganizationPricingRule.effective_from <= today,
        (OrganizationPricingRule.effective_to == None) | (OrganizationPricingRule.effective_to >= today)
    ).all()

    # Map organization_id -> latest active rule
    rule_by_org = {rule.organization_id: rule for rule in active_rules}
    org_by_id = {org.id: org for org in eligible_orgs}

    active_offers: List[MarketplaceOffer] = []

    for org_id, rule in rule_by_org.items():
        org = org_by_id[org_id]

        # Compute offer amount & lineage
        amount, breakdown, error = compute_provisional_commercial_offer(item, assessment, rule, org)
        if error or amount is None:
            # E.g. Missing required weight for per_kg rule; organization offer is skipped cleanly
            continue

        # Check existing offers for this (item_id, organization_id)
        existing_active = db.query(MarketplaceOffer).filter(
            MarketplaceOffer.item_id == item.id,
            MarketplaceOffer.organization_id == org.id,
            MarketplaceOffer.offer_status == "issued"
        ).first()

        if existing_active:
            # Check if pricing rule version and assessment match
            if (
                existing_active.pricing_rule_id == rule.id and
                existing_active.pricing_rule_version == rule.version and
                existing_active.assessment_id == assessment.id and
                abs(Decimal(str(existing_active.provisional_amount)) - amount) < Decimal("0.001")
            ):
                # Idempotent match: keep existing active offer
                active_offers.append(existing_active)
                continue
            else:
                # Prior offer is outdated; withdraw it transactionally before inserting new version
                existing_active.offer_status = "withdrawn"
                db.flush()

        # Insert new provisional commercial offer
        new_offer = MarketplaceOffer(
            item_id=item.id,
            organization_id=org.id,
            pricing_rule_id=rule.id,
            pricing_rule_version=rule.version,
            assessment_id=assessment.id,
            provisional_amount=amount,
            calculation_breakdown=json.dumps(breakdown),
            offer_status="issued"
        )
        db.add(new_offer)
        try:
            db.flush()
            active_offers.append(new_offer)
        except IntegrityError:
            # Concurrency fallback: another concurrent worker already inserted an issued offer
            db.rollback()
            existing_concurrent = db.query(MarketplaceOffer).filter(
                MarketplaceOffer.item_id == item.id,
                MarketplaceOffer.organization_id == org.id,
                MarketplaceOffer.offer_status == "issued"
            ).first()
            if existing_concurrent:
                active_offers.append(existing_concurrent)

    db.commit()
    for off in active_offers:
        db.refresh(off)

    return active_offers
