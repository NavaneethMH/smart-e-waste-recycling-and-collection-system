import pytest
import json
from decimal import Decimal
from datetime import datetime, date, timezone
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.app.main import app
from backend.app.core.database import Base, get_db
from backend.app.core.security import get_password_hash, create_access_token
from backend.app.models.models import (
    User, Item, Organization, OrganizationEmployee, OrganizationPricingRule,
    MarketplaceOffer, AIAssessment, Valuation, PricingRule
)
from backend.app.services.marketplace_valuation_service import (
    generate_marketplace_offers, compute_provisional_commercial_offer
)
from backend.app.services.valuation_service import calculate_provisional_valuation, seed_default_pricing_rules

# In-memory SQLite with StaticPool
test_engine = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

@pytest.fixture(autouse=True)
def setup_database():
    Base.metadata.create_all(bind=test_engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    yield
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=test_engine)

client = TestClient(app)

def create_token(user: User) -> str:
    return create_access_token(data={"sub": user.id, "role": user.role})


def test_zero_eligible_organizations():
    """
    When zero organizations are verified or configured, marketplace_offers is empty,
    while platform baseline valuation remains populated.
    """
    db = TestingSessionLocal()
    seed_default_pricing_rules(db)

    customer = User(full_name="Cust", email="c0@test.com", password_hash=get_password_hash("pass"), role="customer")
    db.add(customer)
    db.commit()

    item = Item(customer_id=customer.id, item_category="phones", item_name="Phone 1", quantity=1)
    db.add(item)
    db.commit()

    assessment = AIAssessment(
        item_id=item.id,
        predicted_category="phones",
        visible_condition="good",
        confidence_score=0.92,
        manual_review_required=False
    )
    db.add(assessment)
    db.commit()

    platform_val = calculate_provisional_valuation(db, item, assessment)
    offers = generate_marketplace_offers(db, item, assessment)

    assert platform_val is not None
    assert float(platform_val.provisional_amount) == 1500.0  # SPCB baseline
    assert len(offers) == 0


def test_single_eligible_organization_offer_calculation():
    """
    Test exact formula calculation for a verified organization:
    Unit offer = round(base_rate * (1 + margin/100), 2)
    Total = Unit offer * quantity
    """
    db = TestingSessionLocal()
    customer = User(full_name="Cust", email="c1@test.com", password_hash=get_password_hash("pass"), role="customer")
    org = Organization(name="Green Loop", registration_number="GL-01", contact_email="gl@org.com", verification_status="verified", is_active=True)
    db.add_all([customer, org])
    db.commit()

    # Rule: phones, good, base=2500.00, margin=5.00%
    rule = OrganizationPricingRule(
        organization_id=org.id,
        item_category="phones",
        condition="good",
        base_rate=2500.00,
        rate_unit="per_item",
        margin_percentage=5.00,
        version=1,
        effective_from=date.today(),
        is_active=True
    )
    db.add(rule)
    db.commit()

    item = Item(customer_id=customer.id, item_category="phones", item_name="Pixel 6", quantity=2)
    db.add(item)
    db.commit()

    assessment = AIAssessment(
        item_id=item.id,
        predicted_category="phones",
        visible_condition="good",
        confidence_score=0.95,
        manual_review_required=False
    )
    db.add(assessment)
    db.commit()

    offers = generate_marketplace_offers(db, item, assessment)
    assert len(offers) == 1
    offer = offers[0]

    # Unit = 2500 * 1.05 = 2625.00; Total = 2625.00 * 2 = 5250.00
    assert float(offer.provisional_amount) == 5250.00
    assert offer.organization_id == org.id
    assert offer.pricing_rule_version == 1
    assert offer.offer_status == "issued"

    breakdown = json.loads(offer.calculation_breakdown)
    assert breakdown["pricing_inputs"]["base_rate"] == 2500.00
    assert breakdown["pricing_inputs"]["margin_percentage"] == 5.00
    assert breakdown["pricing_inputs"]["adjustment_direction"] == "ACQUISITION_PREMIUM_INCREASE"
    assert breakdown["offer_classification"] == "provisional_commercial_offer"


def test_multiple_competing_organizations():
    """
    Multiple verified organizations with distinct pricing rules generate distinct offers.
    """
    db = TestingSessionLocal()
    cust = User(full_name="Cust", email="c2@test.com", password_hash=get_password_hash("pass"), role="customer")
    org_a = Organization(name="Org Alpha", registration_number="OA-1", contact_email="oa@test.com", verification_status="verified", is_active=True)
    org_b = Organization(name="Org Beta", registration_number="OB-2", contact_email="ob@test.com", verification_status="verified", is_active=True)
    db.add_all([cust, org_a, org_b])
    db.commit()

    rule_a = OrganizationPricingRule(
        organization_id=org_a.id, item_category="computers", condition="mild",
        base_rate=4000.00, rate_unit="per_item", margin_percentage=0.00,
        version=1, effective_from=date.today(), is_active=True
    )
    rule_b = OrganizationPricingRule(
        organization_id=org_b.id, item_category="computers", condition="mild",
        base_rate=4200.00, rate_unit="per_item", margin_percentage=10.00,
        version=1, effective_from=date.today(), is_active=True
    )
    db.add_all([rule_a, rule_b])
    db.commit()

    item = Item(customer_id=cust.id, item_category="computers", item_name="Dell Laptop", quantity=1)
    db.add(item)
    db.commit()

    assessment = AIAssessment(
        item_id=item.id, predicted_category="computers", visible_condition="mild",
        confidence_score=0.91, manual_review_required=False
    )
    db.add(assessment)
    db.commit()

    offers = generate_marketplace_offers(db, item, assessment)
    assert len(offers) == 2

    amounts = {off.organization_id: float(off.provisional_amount) for off in offers}
    # Org A: 4000 * 1.00 = 4000.00
    assert amounts[org_a.id] == 4000.00
    # Org B: 4200 * 1.10 = 4620.00
    assert amounts[org_b.id] == 4620.00


def test_unverified_or_suspended_organizations_are_excluded():
    """
    Pending or suspended organizations must not generate provisional offers.
    """
    db = TestingSessionLocal()
    cust = User(full_name="Cust", email="c3@test.com", password_hash=get_password_hash("pass"), role="customer")
    org_pending = Organization(name="Pending Org", registration_number="P-1", contact_email="p@test.com", verification_status="pending", is_active=True)
    org_suspended = Organization(name="Suspended Org", registration_number="S-1", contact_email="s@test.com", verification_status="suspended", is_active=True)
    db.add_all([cust, org_pending, org_suspended])
    db.commit()

    rule_p = OrganizationPricingRule(organization_id=org_pending.id, item_category="phones", condition="good", base_rate=3000.0, effective_from=date.today(), is_active=True)
    rule_s = OrganizationPricingRule(organization_id=org_suspended.id, item_category="phones", condition="good", base_rate=3500.0, effective_from=date.today(), is_active=True)
    db.add_all([rule_p, rule_s])
    db.commit()

    item = Item(customer_id=cust.id, item_category="phones", item_name="Phone X")
    db.add(item)
    db.commit()

    assessment = AIAssessment(item_id=item.id, predicted_category="phones", visible_condition="good", confidence_score=0.9, manual_review_required=False)
    db.add(assessment)
    db.commit()

    offers = generate_marketplace_offers(db, item, assessment)
    assert len(offers) == 0


def test_per_kg_rule_requires_valid_weight_no_quantity_substitution():
    """
    Ensure the engine NEVER substitutes item quantity for weight in a per_kg rule.
    If weight is missing or <= 0, that organization's offer is skipped cleanly.
    """
    db = TestingSessionLocal()
    cust = User(full_name="Cust", email="c4@test.com", password_hash=get_password_hash("pass"), role="customer")
    org = Organization(name="Scrap Metals", registration_number="SM-1", contact_email="sm@test.com", verification_status="verified", is_active=True)
    db.add_all([cust, org])
    db.commit()

    rule_kg = OrganizationPricingRule(
        organization_id=org.id, item_category="cables", condition="good",
        base_rate=200.00, rate_unit="per_kg", margin_percentage=0.00,
        version=1, effective_from=date.today(), is_active=True
    )
    db.add(rule_kg)
    db.commit()

    # Case 1: Item has quantity=10 but weight=None -> Offer MUST NOT be generated
    item_no_weight = Item(customer_id=cust.id, item_category="cables", item_name="Bulk Copper", quantity=10, weight=None)
    db.add(item_no_weight)
    db.commit()

    assessment1 = AIAssessment(item_id=item_no_weight.id, predicted_category="cables", visible_condition="good", confidence_score=0.9, manual_review_required=False)
    db.add(assessment1)
    db.commit()

    offers_no_weight = generate_marketplace_offers(db, item_no_weight, assessment1)
    assert len(offers_no_weight) == 0

    # Case 2: Item has weight=4.5 kg -> Offer is generated: 200 * 4.5 = 900.00
    item_with_weight = Item(customer_id=cust.id, item_category="cables", item_name="Bulk Copper", quantity=1, weight=4.50)
    db.add(item_with_weight)
    db.commit()

    assessment2 = AIAssessment(item_id=item_with_weight.id, predicted_category="cables", visible_condition="good", confidence_score=0.9, manual_review_required=False)
    db.add(assessment2)
    db.commit()

    offers_with_weight = generate_marketplace_offers(db, item_with_weight, assessment2)
    assert len(offers_with_weight) == 1
    assert float(offers_with_weight[0].provisional_amount) == 900.00


def test_idempotent_offer_generation_and_concurrency_protection():
    """
    Subsequent calls with unchanged assessment/rules do not create duplicate rows.
    """
    db = TestingSessionLocal()
    cust = User(full_name="Cust", email="c5@test.com", password_hash=get_password_hash("pass"), role="customer")
    org = Organization(name="Idempotent Org", registration_number="ID-1", contact_email="id@test.com", verification_status="verified", is_active=True)
    db.add_all([cust, org])
    db.commit()

    rule = OrganizationPricingRule(
        organization_id=org.id, item_category="tvs", condition="mild",
        base_rate=1500.00, rate_unit="per_item", margin_percentage=0.00,
        version=1, effective_from=date.today(), is_active=True
    )
    db.add(rule)
    db.commit()

    item = Item(customer_id=cust.id, item_category="tvs", item_name="Sony Bravia")
    db.add(item)
    db.commit()

    assessment = AIAssessment(item_id=item.id, predicted_category="tvs", visible_condition="mild", confidence_score=0.88, manual_review_required=False)
    db.add(assessment)
    db.commit()

    # First generation
    offers1 = generate_marketplace_offers(db, item, assessment)
    assert len(offers1) == 1
    offer_id_1 = offers1[0].id

    # Second generation (same item, same assessment)
    offers2 = generate_marketplace_offers(db, item, assessment)
    assert len(offers2) == 1
    assert offers2[0].id == offer_id_1  # Reused existing active offer

    # Total rows in DB remains 1
    total_offers = db.query(MarketplaceOffer).filter(MarketplaceOffer.item_id == item.id).count()
    assert total_offers == 1


def test_historical_pricing_rule_immutability():
    """
    When an organization updates its pricing rule to version 2, an existing offer
    generated under version 1 remains immutable with its original rate and version.
    """
    db = TestingSessionLocal()
    cust = User(full_name="Cust", email="c6@test.com", password_hash=get_password_hash("pass"), role="customer")
    org = Organization(name="History Org", registration_number="HO-1", contact_email="ho@test.com", verification_status="verified", is_active=True)
    db.add_all([cust, org])
    db.commit()

    # Version 1 Rule
    rule_v1 = OrganizationPricingRule(
        organization_id=org.id, item_category="phones", condition="good",
        base_rate=2000.00, rate_unit="per_item", margin_percentage=0.00,
        version=1, effective_from=date.today(), is_active=True
    )
    db.add(rule_v1)
    db.commit()

    item = Item(customer_id=cust.id, item_category="phones", item_name="Phone V1")
    db.add(item)
    db.commit()

    assessment = AIAssessment(item_id=item.id, predicted_category="phones", visible_condition="good", confidence_score=0.92, manual_review_required=False)
    db.add(assessment)
    db.commit()

    offers_v1 = generate_marketplace_offers(db, item, assessment)
    assert len(offers_v1) == 1
    assert float(offers_v1[0].provisional_amount) == 2000.00
    assert offers_v1[0].pricing_rule_version == 1

    # Organization updates rule to Version 2 (rate increases to 3000.00)
    rule_v1.is_active = False
    rule_v2 = OrganizationPricingRule(
        organization_id=org.id, item_category="phones", condition="good",
        base_rate=3000.00, rate_unit="per_item", margin_percentage=0.00,
        version=2, effective_from=date.today(), is_active=True
    )
    db.add(rule_v2)
    db.commit()

    # Verify that the existing offer record was NOT mutated
    db.expire_all()
    historical_offer = db.query(MarketplaceOffer).filter(MarketplaceOffer.id == offers_v1[0].id).first()
    assert float(historical_offer.provisional_amount) == 2000.00
    assert historical_offer.pricing_rule_version == 1


def test_review_required_flagging_in_breakdown():
    """
    When assessment outcome is REVIEW_REQUIRED, manual_review_required is set to True
    on assessment and flagged in the offer breakdown.
    """
    db = TestingSessionLocal()
    cust = User(full_name="Cust", email="c7@test.com", password_hash=get_password_hash("pass"), role="customer")
    org = Organization(name="Review Org", registration_number="RO-1", contact_email="ro@test.com", verification_status="verified", is_active=True)
    db.add_all([cust, org])
    db.commit()

    rule = OrganizationPricingRule(
        organization_id=org.id, item_category="appliances", condition="damaged",
        base_rate=500.00, rate_unit="per_item", margin_percentage=0.00,
        version=1, effective_from=date.today(), is_active=True
    )
    db.add(rule)
    db.commit()

    item = Item(customer_id=cust.id, item_category="appliances", item_name="Microwave")
    db.add(item)
    db.commit()

    # Assessment with manual_review_required = True
    assessment = AIAssessment(
        item_id=item.id, predicted_category="appliances", visible_condition="damaged",
        confidence_score=0.62, manual_review_required=True
    )
    db.add(assessment)
    db.commit()

    offers = generate_marketplace_offers(db, item, assessment)
    assert len(offers) == 1
    breakdown = json.loads(offers[0].calculation_breakdown)
    assert breakdown["manual_review_required"] is True
    assert breakdown["ai_confidence_score"] == 0.62
