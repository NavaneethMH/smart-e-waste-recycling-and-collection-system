import pytest
import io
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from backend.app.main import app
from backend.app.core.database import Base, get_db
from backend.app.models.models import User, Item, Valuation, CollectionRequest, Purchase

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
    img1_path = "ml/data/test/phones/IMG_00061.jpg"
    img2_path = "ml/data/test/phones/IMG_00062.jpg"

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

    # 7. Verify Detailed Workflow Audit Trail
    detail_res = client.get(f"/api/v1/items/{item_id}", headers=cust_headers)
    assert detail_res.status_code == 200
    detail = detail_res.json()
    assert detail["item"]["status"] == "completed"
    assert len(detail["images"]) == 2
    assert detail["assessment"]["predicted_category"] is not None
    assert detail["inspection"]["inspected_condition"] == "mild"
    assert detail["purchase"]["agreed_amount"] == 950.00
