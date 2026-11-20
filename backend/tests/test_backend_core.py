import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from backend.app.main import app
from backend.app.core.database import Base, get_db
from backend.app.models.models import User

# Use isolated in-memory SQLite with StaticPool so all connections share the same in-memory database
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
    assert user_data["role"] == "customer"
    assert "id" in user_data

    # Duplicate registration rejection
    dup_res = client.post("/api/v1/auth/register", json=reg_payload)
    assert dup_res.status_code == 409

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

    # Wrong password login rejection
    bad_login = client.post("/api/v1/auth/login", json={
        "email": "customer@example.com",
        "password": "wrongpassword123"
    })
    assert bad_login.status_code == 401
    assert "Bearer" in bad_login.headers.get("WWW-Authenticate", "")

    # 3. Access current user info
    me_res = client.get("/api/v1/auth/me", headers=headers)
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "customer@example.com"
    assert me_res.json()["role"] == "customer"

    # Invalid token rejection
    bad_token_res = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer invalid.token.value"})
    assert bad_token_res.status_code == 401
    assert "Bearer" in bad_token_res.headers.get("WWW-Authenticate", "")

    # 4. Inactive user login check
    db = TestingSessionLocal()
    user = db.query(User).filter(User.email == "customer@example.com").first()
    user.is_active = False
    db.commit()
    db.close()

    inactive_login = client.post("/api/v1/auth/login", json=login_payload)
    assert inactive_login.status_code == 401
    assert "Bearer" in inactive_login.headers.get("WWW-Authenticate", "")

    inactive_me = client.get("/api/v1/auth/me", headers=headers)
    assert inactive_me.status_code == 401
    assert "Bearer" in inactive_me.headers.get("WWW-Authenticate", "")

def test_password_length_validation():
    res_short = client.post("/api/v1/auth/register", json={
        "full_name": "Short Pw",
        "email": "short@example.com",
        "password": "short"
    })
    assert res_short.status_code == 422

    res_long = client.post("/api/v1/auth/register", json={
        "full_name": "Long Pw",
        "email": "long@example.com",
        "password": "A" * 75
    })
    assert res_long.status_code == 422

def test_submit_and_list_items():
    # Register & Login User 1
    client.post("/api/v1/auth/register", json={
        "full_name": "User One",
        "email": "user1@example.com",
        "password": "password123"
    })
    login_res1 = client.post("/api/v1/auth/login", json={
        "email": "user1@example.com",
        "password": "password123"
    })
    token1 = login_res1.json()["access_token"]
    headers1 = {"Authorization": f"Bearer {token1}"}

    # Register & Login User 2
    client.post("/api/v1/auth/register", json={
        "full_name": "User Two",
        "email": "user2@example.com",
        "password": "password123"
    })
    login_res2 = client.post("/api/v1/auth/login", json={
        "email": "user2@example.com",
        "password": "password123"
    })
    token2 = login_res2.json()["access_token"]
    headers2 = {"Authorization": f"Bearer {token2}"}

    # User 1 submits item
    item_payload = {
        "item_category": "phones",
        "item_name": "Samsung Galaxy S10",
        "brand": "Samsung",
        "model": "SM-G973F",
        "description": "Screen cracked, minor frame scratches",
        "weight": 0.175,
        "quantity": 1
    }
    post_item_res = client.post("/api/v1/items/", json=item_payload, headers=headers1)
    assert post_item_res.status_code == 201
    item_id = post_item_res.json()["id"]

    # User 1 lists items -> sees 1 item
    list1 = client.get("/api/v1/items/", headers=headers1).json()
    assert len(list1) == 1
    assert list1[0]["id"] == item_id

    # User 2 lists items -> sees 0 items
    list2 = client.get("/api/v1/items/", headers=headers2).json()
    assert len(list2) == 0

    # User 2 attempts to fetch User 1's item -> 403 Forbidden
    forbidden_res = client.get(f"/api/v1/items/{item_id}", headers=headers2)
    assert forbidden_res.status_code == 403

