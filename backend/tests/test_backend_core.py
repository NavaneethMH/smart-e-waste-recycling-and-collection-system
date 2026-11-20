import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from backend.app.main import app
from backend.app.core.database import Base, get_db
from backend.app.models.models import User

SQLALCHEMY_DATABASE_URL = "sqlite:///./test_ewaste.db"

engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def override_get_db():
    try:
        db = TestingSessionLocal()
        yield db
    finally:
        db.close()

app.dependency_overrides[get_db] = override_get_db

@pytest.fixture(autouse=True)
def setup_database():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)

client = TestClient(app)

def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["version"] == "1.0.0"

def test_user_registration_and_login():
    # 1. Register customer
    reg_payload = {
        "full_name": "Test Customer",
        "email": "customer@example.com",
        "phone": "+919876543210",
        "password": "securepassword123"
    }
    reg_res = client.post("/api/v1/auth/register", json=reg_payload)
    assert reg_res.status_code == 201
    user_data = reg_res.json()
    assert user_data["email"] == "customer@example.com"
    assert user_data["role"] == "customer"  # Assigned explicitly by server
    assert "id" in user_data

    # 2. Login
    login_payload = {
        "email": "customer@example.com",
        "password": "securepassword123"
    }
    login_res = client.post("/api/v1/auth/login", json=login_payload)
    assert login_res.status_code == 200
    token_data = login_res.json()
    assert "access_token" in token_data
    assert token_data["token_type"] == "bearer"

    token = token_data["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 3. Access current user info
    me_res = client.get("/api/v1/auth/me", headers=headers)
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "customer@example.com"
    assert me_res.json()["role"] == "customer"

    # 4. Inactive user login check
    # Manually deactivate user in DB to test login rejection
    db = TestingSessionLocal()
    user = db.query(User).filter(User.email == "customer@example.com").first()
    user.is_active = False
    db.commit()
    db.close()

    inactive_login = client.post("/api/v1/auth/login", json=login_payload)
    assert inactive_login.status_code == 401
    assert "Bearer" in inactive_login.headers.get("WWW-Authenticate", "")

    # Inactive user token authentication dependency check
    inactive_me = client.get("/api/v1/auth/me", headers=headers)
    assert inactive_me.status_code == 401
    assert "Bearer" in inactive_me.headers.get("WWW-Authenticate", "")

    # Non-existent user login check
    non_existent_login = client.post("/api/v1/auth/login", json={
        "email": "nonexistent@example.com",
        "password": "anyPassword123"
    })
    assert non_existent_login.status_code == 401
    assert "Bearer" in non_existent_login.headers.get("WWW-Authenticate", "")

def test_password_length_validation():
    # Password too short (<8 chars)
    res_short = client.post("/api/v1/auth/register", json={
        "full_name": "Short Pw",
        "email": "short@example.com",
        "password": "short"
    })
    assert res_short.status_code == 422

    # Password too long (>72 bytes)
    res_long = client.post("/api/v1/auth/register", json={
        "full_name": "Long Pw",
        "email": "long@example.com",
        "password": "A" * 75
    })
    assert res_long.status_code == 422

def test_submit_and_list_items():
    # Register & Login
    client.post("/api/v1/auth/register", json={
        "full_name": "Item Submitter",
        "email": "submitter@example.com",
        "password": "password123",
        "role": "customer"
    })
    login_res = client.post("/api/v1/auth/login", json={
        "email": "submitter@example.com",
        "password": "password123"
    })
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Submit item
    item_payload = {
        "item_category": "phones",
        "item_name": "Samsung Galaxy S10",
        "brand": "Samsung",
        "model": "SM-G973F",
        "description": "Screen cracked, minor frame scratches",
        "weight": 0.175,
        "quantity": 1
    }
    post_item_res = client.post("/api/v1/items/", json=item_payload, headers=headers)
    assert post_item_res.status_code == 201
    item_data = post_item_res.json()
    assert item_data["item_name"] == "Samsung Galaxy S10"
    assert item_data["status"] == "submitted"

    # List items
    get_items_res = client.get("/api/v1/items/", headers=headers)
    assert get_items_res.status_code == 200
    items_list = get_items_res.json()
    assert len(items_list) == 1
    assert items_list[0]["id"] == item_data["id"]
