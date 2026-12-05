"""
Targeted tests for AI classification uncertainty, category consistency safeguards,
conditional marketplace offer exposure, and premature purchase prevention.
"""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from datetime import datetime, timezone

from backend.app.core.database import Base, get_db
from backend.app.models.models import (
    User, Item, ItemImage, AIAssessment, Valuation,
    Organization, OrganizationEmployee, OrganizationPricingRule,
    MarketplaceOffer
)
from backend.app.core.security import get_password_hash
from backend.app.main import app

test_db_file = "./test_safeguards.db"
test_engine = create_engine(f"sqlite:///{test_db_file}", connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

@pytest.fixture(scope="module", autouse=True)
def setup_db():
    import os
    if os.path.exists(test_db_file):
        os.remove(test_db_file)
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
    test_engine.dispose()
    if os.path.exists(test_db_file):
        try:
            os.remove(test_db_file)
        except Exception:
            pass

client = TestClient(app)

def test_category_consistency_safeguard_and_premature_purchase_prevention(setup_db):
    db = TestingSessionLocal()

    # 1. Setup Customer and Org
    cust = User(full_name="Alice User", email="alice@test.org", password_hash=get_password_hash("pass123"), role="customer")
    org = Organization(name="Safeguard Recyclers", registration_number="REG-SAFE-01", contact_email="contact@safe.org", verification_status="verified", is_active=True)
    db.add_all([cust, org])
    db.commit()

    # Add active pricing rules for phones and cables
    for cat in ["phones", "cables"]:
        db.add(OrganizationPricingRule(
            organization_id=org.id,
            item_category=cat,
            condition="good",
            base_rate=5000.0 if cat == "phones" else 200.0,
            rate_unit="per_item",
            margin_percentage=5.0,
            version=1,
            effective_from=datetime.now(timezone.utc).date(),
            is_active=True
        ))
    db.commit()
    cust_id = cust.id
    org_id = org.id
    db.close()

    # Login customer
    login_res = client.post("/api/v1/auth/login", json={"email": "alice@test.org", "password": "pass123"})
    cust_token = login_res.json()["access_token"]
    cust_headers = {"Authorization": f"Bearer {cust_token}"}

    # 2. Customer submits phone
    sub_res = client.post("/api/v1/items/", json={
        "item_category": "phones",
        "item_name": "Pixel 6",
        "quantity": 1
    }, headers=cust_headers)
    assert sub_res.status_code == 201
    item_id = sub_res.json()["id"]

    # 3. Customer uploads a photo of a cable, so the model disagrees with the declared "phones"
    img_path = "ml/data_v2/test/cables/EWV2_CAB_0112.jpg"
    with open(img_path, "rb") as f:
        up_res = client.post(
            f"/api/v1/items/{item_id}/upload-and-assess",
            files=[("files", ("pixel.jpg", f.read(), "image/jpeg"))],
            headers=cust_headers
        )
    assert up_res.status_code == 200
    up_data = up_res.json()

    # Verify Condition 1: Category discrepancy enforces manual_review_required = True
    assessment = up_data["assessment"]
    assert assessment["predicted_category"] == "cables"
    assert assessment["manual_review_required"] is True
    assert "Category discrepancy flagged" in assessment["review_notes"]

    # Verify Condition 2 & 3: Marketplace offer is exposed with conditional notice and confidentiality
    offers = up_data["marketplace_offers"]
    assert len(offers) > 0
    safe_offer = offers[0]
    assert safe_offer["is_conditional_estimate"] is True
    assert safe_offer["manual_review_required"] is True
    assert "Provisional commercial offer subject to physical inspection" in safe_offer["inspection_notice"]
    # Confidentiality verification: internal margins are redacted
    assert "margin_percentage" not in safe_offer
    assert "base_rate" not in safe_offer
    assert "calculation_breakdown" not in safe_offer

    # Verify GET /items/{id}/offers endpoint also preserves conditional status and confidentiality
    get_offers_res = client.get(f"/api/v1/items/{item_id}/offers", headers=cust_headers)
    assert get_offers_res.status_code == 200
    get_offers = get_offers_res.json()
    assert get_offers[0]["is_conditional_estimate"] is True
    assert get_offers[0]["manual_review_required"] is True
    assert "margin_percentage" not in get_offers[0]

    # Verify Condition 4: Customer CANNOT prematurely finalize purchase on a provisional offer
    # without doorstep physical inspection
    premature_decision = client.post(
        f"/api/v1/items/{item_id}/customer-decision",
        data={"approved": True},
        headers=cust_headers
    )
    assert premature_decision.status_code == 400
    assert "Cannot complete final purchase before physical inspection" in premature_decision.json()["detail"]


def test_unset_category_enforces_manual_review(setup_db):
    """
    Verify Condition 6: Submissions with no declared category (empty string or unassigned)
    do not silently bypass uncertainty safeguards.
    """
    login_res = client.post("/api/v1/auth/login", json={"email": "alice@test.org", "password": "pass123"})
    cust_token = login_res.json()["access_token"]
    cust_headers = {"Authorization": f"Bearer {cust_token}"}

    # Submit item with empty category
    sub_res = client.post("/api/v1/items/", json={
        "item_category": "",
        "item_name": "Uncategorized Electronic Gear",
        "quantity": 1
    }, headers=cust_headers)
    assert sub_res.status_code == 201
    item_id = sub_res.json()["id"]

    img_path = "ml/data_v2/test/phones/EWV2_PHO_0052.jpg"
    with open(img_path, "rb") as f:
        up_res = client.post(
            f"/api/v1/items/{item_id}/upload-and-assess",
            files=[("files", ("gear.jpg", f.read(), "image/jpeg"))],
            headers=cust_headers
        )
    assert up_res.status_code == 200
    assessment = up_res.json()["assessment"]
    assert assessment["manual_review_required"] is True
    assert "No customer category declared" in assessment["review_notes"]
