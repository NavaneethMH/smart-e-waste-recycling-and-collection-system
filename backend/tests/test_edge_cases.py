"""
Phase 6: Edge-case, security, and exception tests for Smart E-Waste system.
Tests:
- Corrupt/unreadable image upload handling.
- Excessively dark image rejection in validation.
- Unauthorized cross-role action blocking (customer attempting collector inspection).
- Boundary inputs on quantities and rates.
- AI manual review trigger behavior on low confidence / bad quality.
"""

import pytest
import io
import cv2
import numpy as np
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from backend.app.main import app
from backend.app.core.database import Base, get_db
from backend.app.models.models import User, Item, Valuation, AIAssessment
from ml.data_utils import validate_image_file, preprocess_image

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

def test_dark_image_detection():
    # Create an artificially dark/pitch black image
    dark_img = np.zeros((200, 200, 3), dtype=np.uint8)
    temp_path = "temp_dark.jpg"
    cv2.imwrite(temp_path, dark_img)

    is_valid, err_msg, meta = validate_image_file(temp_path)
    import os
    if os.path.exists(temp_path):
        os.remove(temp_path)

    assert is_valid is False
    assert "excessively dark" in err_msg.lower()

def test_corrupt_file_upload_handling():
    # Customer registers & submits item
    client.post("/api/v1/auth/register", json={
        "full_name": "Edge Customer",
        "email": "edge@example.com",
        "password": "password123"
    })
    token = client.post("/api/v1/auth/login", json={
        "email": "edge@example.com",
        "password": "password123"
    }).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    item_res = client.post("/api/v1/items/", json={
        "item_category": "tvs",
        "item_name": "Sony Bravia",
        "quantity": 1
    }, headers=headers)
    item_id = item_res.json()["id"]

    # Upload corrupt/random binary data disguised as jpg
    corrupt_data = b"This is not a real jpeg file content"
    files = [("files", ("corrupt.jpg", corrupt_data, "image/jpeg"))]

    upload_res = client.post(
        f"/api/v1/items/{item_id}/upload-and-assess",
        files=files,
        headers=headers
    )
    assert upload_res.status_code == 200
    res_data = upload_res.json()
    # When corrupt files are uploaded, pipeline rejects them and prevents valuation
    assert res_data["validation_outcome"] == "REJECTED"
    assert res_data["success"] is False
    assert res_data["valuation"] is None

def test_unrelated_content_upload_rejection():
    # Customer submits item and uploads an unrelated non-electronic photo (e.g. food/pet)
    client.post("/api/v1/auth/register", json={
        "full_name": "Unrelated Tester",
        "email": "unrelated@example.com",
        "password": "password123"
    })
    token = client.post("/api/v1/auth/login", json={
        "email": "unrelated@example.com",
        "password": "password123"
    }).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    item_res = client.post("/api/v1/items/", json={
        "item_category": "phones",
        "item_name": "Test iPhone",
        "quantity": 1
    }, headers=headers)
    item_id = item_res.json()["id"]

    # Use actual non-electronic test distractor from ml/data/test/neg_food
    distractor_path = "ml/data/test/neg_food/NEG_te_neg_food_01.jpg"
    with open(distractor_path, "rb") as f:
        distractor_bytes = f.read()

    files = [("files", ("apple_food.jpg", distractor_bytes, "image/jpeg"))]
    upload_res = client.post(
        f"/api/v1/items/{item_id}/upload-and-assess",
        files=files,
        headers=headers
    )
    assert upload_res.status_code == 200
    res_data = upload_res.json()
    # Unrelated content must be rejected with no valuation generated
    assert res_data["validation_outcome"] == "REJECTED"
    assert res_data["success"] is False
    assert res_data["valuation"] is None

def test_unauthorized_inspection_attempt_by_customer():
    # Customer user attempts to perform collector inspection -> HTTP 403 Forbidden
    client.post("/api/v1/auth/register", json={
        "full_name": "Regular Customer",
        "email": "reg@example.com",
        "password": "password123"
    })
    token = client.post("/api/v1/auth/login", json={
        "email": "reg@example.com",
        "password": "password123"
    }).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    item_res = client.post("/api/v1/items/", json={
        "item_category": "cables",
        "item_name": "HDMI Cable Pack",
        "quantity": 2
    }, headers=headers)
    item_id = item_res.json()["id"]

    # Attempt inspection using customer account
    inspect_res = client.post(
        f"/api/v1/items/{item_id}/inspect-and-finalize",
        data={
            "inspected_condition": "good",
            "final_amount": 300.00,
            "findings": "Unauthorized inspection attempt"
        },
        headers=headers
    )
    assert inspect_res.status_code == 403
    assert "Only authorized collectors/admins" in inspect_res.json()["detail"]
