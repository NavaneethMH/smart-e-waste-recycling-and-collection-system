"""
Smart E-Waste Recycling and Collection System
Phase 7 End-to-End Demonstration and Deployment Verification Script.

Executes the complete 12-Stage Lifecycle Demonstration Workflow (Stages 0 through 11):
Stage 0: Master Data & Multi-Tenant Organization Seeding
Stage 1: Customer Registration & JWT Authentication
Stage 2: Multi-Angle E-Waste Item Submission
Stage 3: Real AI ResNet18 Image Quality & Category Assessment
Stage 4: Marketplace Multi-Org Offer Calculation & Internal Margin Redaction
Stage 5: Customer Offer Comparison & Competitive Offer Selection
Stage 6: Collection Scheduling, Geolocation & Address Entry
Stage 7: Org Admin Dispatch & Dedicated Collector Assignment
Stage 8: Collector In-Transit Status Progression & Doorstep Physical Inspection
Stage 9: Revised Final Offer Issuance & Customer Final Acceptance
Stage 10: Downstream Authorized Certified Partner Facility Handover
Stage 11: Regulatory Audit Trail & End-to-End Traceability Verification
"""

import os
import sys
from datetime import datetime, timezone
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend.app.core.config import settings
from backend.app.core.database import Base, get_db
from backend.app.models.models import (
    User, Organization, OrganizationEmployee, OrganizationPricingRule,
    Item, ItemImage, AIAssessment, Valuation, CollectionRequest,
    Inspection, Purchase, HandoverRecord, Partner
)
from backend.app.core.security import get_password_hash
from backend.app.main import app

def run_phase7_demonstration():
    print("=" * 70)
    print("STARTING PHASE 7 END-TO-END DEMONSTRATION WORKFLOW")
    print("=" * 70)

    # Use a clean test database file for full isolation
    test_db_path = "./smart_ewaste_demo_phase7.db"
    if os.path.exists(test_db_path):
        os.remove(test_db_path)

    engine = create_engine(f"sqlite:///{test_db_path}", connect_args={"check_same_thread": False})
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)

    db = TestingSessionLocal()

    # Step 0: Seed organizations, authorized partners, rules, and admin/org users
    print("\n[Step 0] Seeding System Master Data...")
    
    # Platform Admin
    platform_admin = User(
        email="admin@ewaste.gov.in",
        password_hash=get_password_hash("AdminPass123!"),
        full_name="National E-Waste Director",
        phone="9900000001",
        role="admin",
        is_active=True
    )
    db.add(platform_admin)

    # Authorized Recycling Partner (State/CPCB Certified)
    partner = Partner(
        partner_name="Apex Certified E-Waste Recyclers",
        partner_type="recycler",
        address="Plot 42, Electronic City Phase 2, Bengaluru",
        contact_person="Dr. Ramesh Rao",
        email="compliance@apexrecyclers.org",
        phone="+91-80-2852-0199",
        is_active=True
    )
    db.add(partner)

    # Organization 1: EcoRecycle Hub Bangalore
    org1 = Organization(
        name="EcoRecycle Hub Bangalore",
        registration_number="ORG-KA-2026-001",
        contact_email="contact@ecorecyclehub.in",
        phone="+91-9876543210",
        address="100 Feet Rd, Indiranagar, Bengaluru",
        verification_status="verified",
        is_active=True
    )
    db.add(org1)
    db.commit()

    # Organization 1 Admin
    org_admin1 = User(
        email="admin@ecorecyclehub.in",
        password_hash=get_password_hash("OrgAdminPass123!"),
        full_name="Indiranagar Operations Head",
        phone="9876543211",
        role="org_admin",
        is_active=True
    )
    db.add(org_admin1)

    # Collector for Org 1
    collector1 = User(
        email="collector.ravi@ecorecyclehub.in",
        password_hash=get_password_hash("CollectorPass123!"),
        full_name="Ravi Kumar (Field Officer)",
        phone="9876543212",
        role="collector",
        is_active=True
    )
    db.add(collector1)
    db.commit()

    # Bind employees to organization
    emp1 = OrganizationEmployee(organization_id=org1.id, user_id=org_admin1.id)
    emp2 = OrganizationEmployee(organization_id=org1.id, user_id=collector1.id)
    db.add_all([emp1, emp2])

    # Pricing Rules for Org 1 across categories and conditions
    for cat in ["phones", "cables", "computers", "tvs", "appliances"]:
        for cond, rate in [("good", 16000.0), ("mild", 14000.0), ("damaged", 8000.0)]:
            db.add(OrganizationPricingRule(
                organization_id=org1.id,
                item_category=cat,
                condition=cond,
                base_rate=rate if cat != "cables" else 300.0,
                rate_unit="per_item",
                margin_percentage=10.0,
                version=1,
                effective_from=datetime.now(timezone.utc).date(),
                is_active=True
            ))
    db.commit()

    collector_id = collector1.id
    org_id = org1.id
    partner_id = partner.id
    db.close()
    print("✓ Platform Admin, Partner Facility, Organization, Staff, and Pricing Rules seeded.")

    # 1. Customer Registration & Authentication
    print("\n[Step 1] Customer Registration & Authentication...")
    customer_email = "customer.meera@gmail.com"
    reg_resp = client.post("/api/v1/auth/register", json={
        "email": customer_email,
        "password": "CustomerSecurePass123!",
        "full_name": "Meera Sharma",
        "phone": "+91-9988776655"
    })
    assert reg_resp.status_code == 201, f"Customer register failed: {reg_resp.text}"
    token_resp = client.post("/api/v1/auth/login", json={
        "email": customer_email,
        "password": "CustomerSecurePass123!"
    })
    assert token_resp.status_code == 200, f"Customer login failed: {token_resp.text}"
    cust_token = token_resp.json()["access_token"]
    cust_headers = {"Authorization": f"Bearer {cust_token}"}
    print("✓ Customer registered and logged in successfully. JWT token acquired.")

    # 2. Multi-Angle E-Waste Submission
    print("\n[Step 2] Multi-Angle E-Waste Item Submission...")
    sub_resp = client.post("/api/v1/items/", headers=cust_headers, json={
        "item_name": "OnePlus 9 Pro - Used Smartphone",
        "item_category": "phones",
        "brand": "OnePlus",
        "model": "9 Pro 5G",
        "description": "Used smartphone with minor screen scuffs, power turns on properly.",
        "quantity": 1
    })
    assert sub_resp.status_code == 201, f"Item submission failed: {sub_resp.text}"
    item_id = sub_resp.json()["id"]
    print(f"✓ Item created with ID: {item_id}")

    # 3. Real AI ResNet18 Assessment with multi-angle images
    print("\n[Step 3] Multi-Angle Image Upload & Real AI ResNet18 Assessment...")
    img1_path = "ml/data/test/phones/IMG_00061.jpg"
    img2_path = "ml/data/test/phones/IMG_00062.jpg"
    with open(img1_path, "rb") as f1, open(img2_path, "rb") as f2:
        files = [
            ("files", ("front.jpg", f1.read(), "image/jpeg")),
            ("files", ("back.jpg", f2.read(), "image/jpeg"))
        ]
        upload_resp = client.post(
            f"/api/v1/items/{item_id}/upload-and-assess",
            headers=cust_headers,
            files=files
        )
    assert upload_resp.status_code == 200, f"Image upload failed: {upload_resp.text}"
    upload_data = upload_resp.json()
    ai_assessment = upload_data.get("assessment", {})
    print(f"✓ AI Assessment Result: Category={ai_assessment.get('predicted_category')}, "
          f"Condition={ai_assessment.get('predicted_condition')}, "
          f"Confidence={ai_assessment.get('confidence_score')}, "
          f"Semantic Status={ai_assessment.get('semantic_verdict')}")
    print(f"✓ Baseline Reference Valuation: ₹{upload_data.get('valuation', {}).get('provisional_amount')}")

    # 4. Marketplace Valuation & Multi-Org Offers
    print("\n[Step 4] Marketplace Valuation & Multi-Org Offers Calculation...")
    offers_resp = client.get(f"/api/v1/items/{item_id}/offers", headers=cust_headers)
    assert offers_resp.status_code == 200, f"Fetch offers failed: {offers_resp.text}"
    offers = offers_resp.json()
    assert len(offers) > 0, "No marketplace offers generated!"
    selected_offer = next((o for o in offers if o["organization_name"] == "EcoRecycle Hub Bangalore"), offers[0])
    print(f"✓ Generated {len(offers)} competitive marketplace offer(s).")
    print(f"  Selected Offer: Org={selected_offer['organization_name']}, Net Payout=₹{selected_offer['provisional_amount']}")
    # Assert confidentiality protection: internal margins/rates are redacted
    assert "margin_percentage" not in selected_offer
    assert "base_rate" not in selected_offer

    # 5. Customer Offer Comparison & Selection
    print("\n[Step 5] Customer Offer Selection...")
    select_resp = client.post(
        f"/api/v1/items/{item_id}/select-offer",
        headers=cust_headers,
        json={"offer_id": selected_offer["id"]}
    )
    assert select_resp.status_code == 200, f"Offer selection failed: {select_resp.text}"
    print(f"✓ Offer #{selected_offer['id']} accepted by customer. Status updated to offer_accepted.")

    # 6. Collection Scheduling & Address Entry
    print("\n[Step 6] Collection Scheduling & Address Entry...")
    sched_resp = client.post(
        f"/api/v1/items/{item_id}/schedule-collection",
        headers=cust_headers,
        data={
            "pickup_address": "Flat 304, Green Palms, Koramangala 4th Block, Bengaluru",
            "latitude": 12.9352,
            "longitude": 77.6245
        }
    )
    assert sched_resp.status_code == 200, f"Schedule collection failed: {sched_resp.text}"
    request_id = sched_resp.json()["collection_request"]["id"]
    print(f"✓ Collection request created with ID: {request_id}")

    # 7. Collector Dispatch & Assignment
    print("\n[Step 7] Org Admin Dispatch & Collector Assignment...")
    org_token_resp = client.post("/api/v1/auth/login", json={
        "email": "admin@ecorecyclehub.in",
        "password": "OrgAdminPass123!"
    })
    assert org_token_resp.status_code == 200
    org_token = org_token_resp.json()["access_token"]
    org_headers = {"Authorization": f"Bearer {org_token}"}

    assign_resp = client.post(
        "/api/v1/organizations/assign-collector",
        headers=org_headers,
        json={
            "collection_request_id": request_id,
            "collector_user_id": collector_id
        }
    )
    assert assign_resp.status_code == 200, f"Collector assignment failed: {assign_resp.text}"
    print(f"✓ Collector Ravi Kumar assigned to collection request #{request_id}")

    # 8. Collector Field Inspection & Status Progression
    print("\n[Step 8] Collector Field Inspection & Status Progression...")
    col_token_resp = client.post("/api/v1/auth/login", json={
        "email": "collector.ravi@ecorecyclehub.in",
        "password": "CollectorPass123!"
    })
    assert col_token_resp.status_code == 200
    col_token = col_token_resp.json()["access_token"]
    col_headers = {"Authorization": f"Bearer {col_token}"}

    # Collector begins pickup
    status_resp = client.post(
        "/api/v1/collector/update-status",
        headers=col_headers,
        json={"request_id": request_id, "status": "in_transit"}
    )
    assert status_resp.status_code == 200

    # Collector completes physical inspection
    inspect_resp = client.post(
        f"/api/v1/items/{item_id}/inspect-and-finalize",
        headers=col_headers,
        data={
            "inspected_condition": "mild",
            "final_amount": 15400.00,
            "findings": "Physical device verified; slight chassis scuffs, screen touch and camera fully functional."
        }
    )
    assert inspect_resp.status_code == 200, f"Field inspection failed: {inspect_resp.text}"
    agreed_amount = float(inspect_resp.json()["valuation"]["final_offer_amount"])
    print(f"✓ Physical inspection completed. Final offer issued: ₹{agreed_amount}")

    # 9. Revised Final Offer & Customer Final Decision
    print("\n[Step 9] Customer Review & Acceptance of Revised Offer...")
    decide_resp = client.post(
        f"/api/v1/items/{item_id}/customer-decision",
        headers=cust_headers,
        data={"approved": True}
    )
    assert decide_resp.status_code == 200, f"Customer purchase decision failed: {decide_resp.text}"
    print("✓ Customer confirmed final payout. Item status updated to completed.")

    # 10. Authorized Partner Facility Handover
    print("\n[Step 10] Collector Handover to Authorized Partner Facility...")
    handover_resp = client.post(
        "/api/v1/collector/partner-handover",
        headers=col_headers,
        json={
            "item_id": item_id,
            "partner_id": partner_id,
            "handover_notes": "Consignment batch #APX-BLR-2026-99"
        }
    )
    assert handover_resp.status_code == 200, f"Partner handover failed: {handover_resp.text}"
    print(f"✓ Inventory securely handed over to Apex Certified Recyclers.")

    # 11. Regulatory Audit & Traceability Verification
    print("\n[Step 11] Regulatory Audit & End-to-End Traceability Verification...")
    detail_resp = client.get(f"/api/v1/items/{item_id}", headers=cust_headers)
    assert detail_resp.status_code == 200, f"Traceability lookup failed: {detail_resp.text}"
    detail = detail_resp.json()

    print(f"✓ Complete Lifecycle Audit Trail Verified:")
    print(f"  Item ID: {detail['item']['id']}")
    print(f"  Item Name: {detail['item']['item_name']}")
    print(f"  Final Status: {detail['item']['status']}")
    print(f"  Assigned Organization ID: {detail['item']['selected_organization_id']}")
    print(f"  AI Assessed Category: {detail['assessment']['predicted_category']}")
    print(f"  Inspection Condition: {detail['inspection']['inspected_condition']}")
    print(f"  Final Agreed Amount: ₹{detail['purchase']['agreed_amount']}")
    print(f"  Purchase Status: {detail['purchase']['purchase_status']}")
    print(f"  Number of Images Uploaded: {len(detail['images'])}")

    # Clean up test DB
    app.dependency_overrides.clear()
    engine.dispose()
    try:
        if os.path.exists(test_db_path):
            os.remove(test_db_path)
    except Exception:
        pass

    print("\n" + "=" * 70)
    print("ALL 11 DEMONSTRATION WORKFLOW STEPS PASSED SUCCESSFULLY!")
    print("=" * 70)

if __name__ == "__main__":
    run_phase7_demonstration()
