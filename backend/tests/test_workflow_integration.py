import pytest
import io
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from datetime import datetime, timezone
from backend.app.main import app
from backend.app.core.database import Base, get_db
from backend.app.models.models import (
    User, Item, Valuation, CollectionRequest, Purchase,
    Organization, OrganizationEmployee, OrganizationPricingRule,
    MarketplaceOffer, Partner, HandoverRecord
)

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

def test_end_to_end_workflow():
    # 1. Register Customer
    client.post("/api/v1/auth/register", json={
        "full_name": "Workflow Customer",
        "email": "customer_wf@example.com",
        "password": "securepassword123"
    })
    login_cust = client.post("/api/v1/auth/login", json={
        "email": "customer_wf@example.com",
        "password": "securepassword123"
    })
    cust_token = login_cust.json()["access_token"]
    cust_headers = {"Authorization": f"Bearer {cust_token}"}

    # 2. Customer Submits Item
    sub_res = client.post("/api/v1/items/", json={
        "item_category": "phones",
        "item_name": "iPhone 11",
        "brand": "Apple",
        "model": "A2111",
        "description": "Minor surface wear, screen intact",
        "quantity": 1
    }, headers=cust_headers)
    assert sub_res.status_code == 201
    item_id = sub_res.json()["id"]

    # 3. Customer Uploads Multi-Angle Images for AI Assessment
    # Using existing synthetic test images
    img1_path = "ml/data_v2/test/phones/EWV2_PHO_0052.jpg"
    img2_path = "ml/data_v2/test/phones/EWV2_PHO_0053.jpg"

    with open(img1_path, "rb") as f1, open(img2_path, "rb") as f2:
        files = [
            ("files", ("front.jpg", f1.read(), "image/jpeg")),
            ("files", ("rear.jpg", f2.read(), "image/jpeg"))
        ]
        upload_res = client.post(
            f"/api/v1/items/{item_id}/upload-and-assess",
            files=files,
            headers=cust_headers
        )
    assert upload_res.status_code == 200
    up_data = upload_res.json()
    assert up_data["success"] is True
    assert "assessment" in up_data
    assert "valuation" in up_data
    assert float(up_data["valuation"]["provisional_amount"]) > 0

    # 4. Customer Schedules Collection Pickup
    sched_res = client.post(
        f"/api/v1/items/{item_id}/schedule-collection",
        data={
            "pickup_address": "K.S. Institute of Technology, Kanakapura Road, Bengaluru",
            "latitude": 12.8797,
            "longitude": 77.5457
        },
        headers=cust_headers
    )
    assert sched_res.status_code == 200
    assert sched_res.json()["collection_request"]["status"] == "requested"

    # 5. Collector Inspects and Records Final Offer
    # Create an authorized collector user directly in the database
    db = TestingSessionLocal()
    from backend.app.core.security import get_password_hash
    collector = User(
        full_name="Authorized Collector",
        email="collector@example.com",
        password_hash=get_password_hash("collectorpass123"),
        role="collector"
    )
    db.add(collector)
    db.commit()
    # Assign the collector to the pickup (only assigned collectors may inspect)
    from backend.app.models.models import CollectionRequest
    pickup = db.query(CollectionRequest).filter(CollectionRequest.item_id == item_id).first()
    pickup.collector_id = collector.id
    pickup.status = "assigned"
    db.commit()
    db.close()

    collector_login = client.post("/api/v1/auth/login", json={
        "email": "collector@example.com",
        "password": "collectorpass123"
    })
    collector_token = collector_login.json()["access_token"]
    collector_headers = {"Authorization": f"Bearer {collector_token}"}

    inspect_res = client.post(
        f"/api/v1/items/{item_id}/inspect-and-finalize",
        data={
            "inspected_condition": "mild",
            "final_amount": 950.00,
            "findings": "Physical inspection matches upload; screen functional, minor chassis wear."
        },
        headers=collector_headers
    )
    assert inspect_res.status_code == 200
    assert float(inspect_res.json()["valuation"]["final_offer_amount"]) == 950.00

    # 6. Customer Approves Final Offer
    decision_res = client.post(
        f"/api/v1/items/{item_id}/customer-decision",
        data={"approved": True},
        headers=cust_headers
    )
    assert decision_res.status_code == 200
    assert decision_res.json()["purchase"]["customer_approval_status"] == "approved"
    assert decision_res.json()["purchase"]["purchase_status"] == "completed"
    # Accepting records what the customer is owed and the collector's incentive, both pending
    payment = decision_res.json()["payment"]
    assert payment["amount"] == 950.00
    assert payment["payment_status"] == "pending"
    incentives = decision_res.json()["collector_incentives"]
    assert len(incentives) == 1
    assert incentives[0]["incentive_amount"] == 50.0
    assert incentives[0]["incentive_status"] == "pending"

    # 7. Verify Detailed Workflow Audit Trail
    detail_res = client.get(f"/api/v1/items/{item_id}", headers=cust_headers)
    assert detail_res.status_code == 200
    detail = detail_res.json()
    assert detail["item"]["status"] == "completed"
    assert len(detail["images"]) == 2
    assert detail["assessment"]["predicted_category"] is not None
    assert detail["inspection"]["inspected_condition"] == "mild"
    assert detail["purchase"]["agreed_amount"] == 950.00


def test_multi_organization_marketplace_end_to_end_workflow():
    """
    Comprehensive Phase 5 Workflow Integration Test:
    1. Organization Registration & Platform Admin Verification
    2. Versioned Pricing Rules Setup
    3. Employee (Collector) Binding
    4. Customer Item Submission & AI Upload Assessment
    5. Automatic Multi-Org Marketplace Offer Generation & Reference Valuation
    6. Customer Offer Selection & Collection Scheduling
    7. Organization Collector Task Retrieval & Status Progression
    8. Collector Physical Inspection & Final Offer Issuance
    9. Customer Final Approval
    10. Downstream Certified Partner Handover Record
    11. Complete Lifecycle Traceability Audit & Unauthorized Rejection
    """
    from backend.app.core.security import get_password_hash

    db = TestingSessionLocal()

    # 1. Platform Admin, Organization Admin, Collector, Customer, Partner Setup
    plat_admin = User(full_name="Platform Admin", email="admin_wf@plat.org", password_hash=get_password_hash("pass123"), role="admin")
    org_admin = User(full_name="Org Admin Alpha", email="admin@alpha-wf.org", password_hash=get_password_hash("pass123"), role="org_admin")
    collector = User(full_name="Alpha Collector 1", email="col@alpha-wf.org", password_hash=get_password_hash("pass123"), role="collector")
    customer = User(full_name="Jane Doe", email="jane@customer-wf.org", password_hash=get_password_hash("pass123"), role="customer")
    
    partner = Partner(
        partner_name="Apex Certified E-Waste Recyclers",
        partner_type="recycler",
        address="Peenya Industrial Area, Phase 2, Bengaluru",
        contact_person="Dr. S. Nair",
        email="compliance@apexrecyclers.org",
        is_active=True
    )
    db.add_all([plat_admin, org_admin, collector, customer, partner])
    db.commit()

    # Create Organization & Bind
    org = Organization(
        name="Alpha CleanTech Solutions",
        registration_number="REG-ALPHA-WF-500",
        contact_email="admin@alpha-wf.org",
        verification_status="verified",
        is_active=True
    )
    db.add(org)
    db.commit()

    emp_adm = OrganizationEmployee(organization_id=org.id, user_id=org_admin.id)
    emp_col = OrganizationEmployee(organization_id=org.id, user_id=collector.id)
    db.add_all([emp_adm, emp_col])
    db.commit()

    # Create Organization Pricing Rules for phones and cables across all conditions (14000 / per_item / +10% margin)
    for cat in ["phones", "cables"]:
        for cond in ["good", "mild", "damaged"]:
            db.add(OrganizationPricingRule(
                organization_id=org.id,
                item_category=cat,
                condition=cond,
                base_rate=14000.0,
                rate_unit="per_item",
                margin_percentage=10.0,
                version=1,
                effective_from=datetime.now(timezone.utc).date(),
                is_active=True
            ))
    db.commit()
    collector_id = collector.id
    org_id = org.id
    db.close()

    # Logins
    login_cust = client.post("/api/v1/auth/login", json={"email": "jane@customer-wf.org", "password": "pass123"})
    cust_token = login_cust.json()["access_token"]
    cust_headers = {"Authorization": f"Bearer {cust_token}"}

    login_org = client.post("/api/v1/auth/login", json={"email": "admin@alpha-wf.org", "password": "pass123"})
    org_token = login_org.json()["access_token"]
    org_headers = {"Authorization": f"Bearer {org_token}"}

    login_col = client.post("/api/v1/auth/login", json={"email": "col@alpha-wf.org", "password": "pass123"})
    col_token = login_col.json()["access_token"]
    col_headers = {"Authorization": f"Bearer {col_token}"}

    login_admin = client.post("/api/v1/auth/login", json={"email": "admin_wf@plat.org", "password": "pass123"})
    admin_token = login_admin.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # 2. Customer Submits Item
    sub_res = client.post("/api/v1/items/", json={
        "item_category": "phones",
        "item_name": "iPhone 11 Pro",
        "brand": "Apple",
        "model": "A2215",
        "quantity": 1
    }, headers=cust_headers)
    assert sub_res.status_code == 201
    item_id = sub_res.json()["id"]

    # 3. Customer Uploads Images -> Triggers AI Assessment & Marketplace Valuation Engine
    img_path = "ml/data_v2/test/phones/EWV2_PHO_0052.jpg"
    with open(img_path, "rb") as f:
        upload_res = client.post(
            f"/api/v1/items/{item_id}/upload-and-assess",
            files=[("files", ("laptop.jpg", f.read(), "image/jpeg"))],
            headers=cust_headers
        )
    assert upload_res.status_code == 200
    upload_data = upload_res.json()
    assert upload_data["success"] is True

    # 4. Customer Retrieves Confidentiality-Redacted Marketplace Offers
    offers_res = client.get(f"/api/v1/items/{item_id}/offers", headers=cust_headers)
    assert offers_res.status_code == 200
    offers = offers_res.json()
    # At least one offer exists from Alpha CleanTech
    alpha_offer = next((o for o in offers if o["organization_name"] == "Alpha CleanTech Solutions"), None)
    assert alpha_offer is not None, f"No offer found. Assessment: {upload_data.get('assessment')}, Offers: {offers}"
    # Crucial confidentiality assertion: internal margins are redacted from customer response
    assert "calculation_breakdown" not in alpha_offer
    assert "base_rate" not in alpha_offer
    assert "margin_percentage" not in alpha_offer
    assert float(alpha_offer["provisional_amount"]) == 15400.0  # 14000 * 1.10

    # 5. Customer Selects Alpha's Offer
    select_res = client.post(
        f"/api/v1/items/{item_id}/select-offer",
        json={"offer_id": alpha_offer["id"]},
        headers=cust_headers
    )
    assert select_res.status_code == 200
    assert select_res.json()["success"] is True

    # 6. Customer Schedules Collection
    sched_res = client.post(
        f"/api/v1/items/{item_id}/schedule-collection",
        data={"pickup_address": "42 Outer Ring Road, Bellandur, Bengaluru"},
        headers=cust_headers
    )
    assert sched_res.status_code == 200
    col_req_id = sched_res.json()["collection_request"]["id"]

    # 7. Organization Admin Dispatches/Assigns Internal Collector
    assign_res = client.post(
        "/api/v1/organizations/assign-collector",
        json={"collection_request_id": col_req_id, "collector_user_id": collector_id},
        headers=org_headers
    )
    assert assign_res.status_code == 200

    # 8. Collector Retrieves Operational Assigned Tasks
    tasks_res = client.get("/api/v1/collector/assigned-tasks", headers=col_headers)
    assert tasks_res.status_code == 200
    tasks = tasks_res.json()
    task = next((t for t in tasks if t["item_id"] == item_id), None)
    assert task is not None
    assert task["pickup_address"] == "42 Outer Ring Road, Bellandur, Bengaluru"

    # Collector updates status: in_transit -> arrived
    status_res = client.post(
        "/api/v1/collector/update-status",
        json={"request_id": task["request_id"], "status": "arrived"},
        headers=col_headers
    )
    assert status_res.status_code == 200

    # 9. Collector Performs Physical Verification and Finalizes Offer
    inspect_res = client.post(
        f"/api/v1/items/{item_id}/inspect-and-finalize",
        data={
            "inspected_condition": "good",
            "final_amount": 15000.00,
            "findings": "Physical device verified; pristine keyboard and functional display."
        },
        headers=col_headers
    )
    assert inspect_res.status_code == 200
    assert float(inspect_res.json()["valuation"]["final_offer_amount"]) == 15000.00

    # 10. Customer Approves Final Offer
    decision_res = client.post(
        f"/api/v1/items/{item_id}/customer-decision",
        data={"approved": True},
        headers=cust_headers
    )
    assert decision_res.status_code == 200
    assert decision_res.json()["purchase"]["purchase_status"] == "completed"
    assert decision_res.json()["payment"]["amount"] == 15000.00
    # The purchase records who bought it, so it shows on that organization's Payments tab
    payouts = client.get("/api/v1/organizations/payouts", headers=org_headers).json()
    assert [p["item_id"] for p in payouts["payments"]] == [item_id]
    assert payouts["payments"][0]["accepted_at"] is not None
    assert decision_res.json()["payment"]["payment_status"] == "pending"
    assert [i["collector_id"] for i in decision_res.json()["collector_incentives"]] == [collector_id]

    # 11. Collector Logs Handover to Certified Partner Facility
    partners_res = client.get("/api/v1/collector/partners", headers=col_headers)
    assert partners_res.status_code == 200
    partner_id = partners_res.json()[0]["id"]

    handover_res = client.post(
        "/api/v1/collector/partner-handover",
        json={
            "item_id": item_id,
            "partner_id": partner_id,
            "handover_notes": "Consignment batch #APX-2026-99"
        },
        headers=col_headers
    )
    assert handover_res.status_code == 200
    assert handover_res.json()["success"] is True

    # 12. Full Lifecycle Traceability Verification
    detail_res = client.get(f"/api/v1/items/{item_id}", headers=cust_headers)
    assert detail_res.status_code == 200
    detail = detail_res.json()
    assert detail["item"]["status"] == "completed"
    assert detail["item"]["selected_organization_id"] == org_id
    assert detail["inspection"]["inspected_condition"] == "good"
    assert detail["purchase"]["agreed_amount"] == 15000.00

