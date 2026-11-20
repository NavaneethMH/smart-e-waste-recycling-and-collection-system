import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from backend.app.main import app
from backend.app.core.database import Base, get_db
from backend.app.core.security import get_password_hash
from backend.app.models.models import User, Item, CollectionRequest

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

def seed_test_users():
    db = TestingSessionLocal()
    # Customer
    customer = User(
        full_name="Regular Customer",
        email="customer@example.com",
        password_hash=get_password_hash("password123"),
        role="customer"
    )
    # Collector
    collector = User(
        full_name="Field Collector",
        email="collector@example.com",
        password_hash=get_password_hash("password123"),
        role="collector"
    )
    # Admin
    admin = User(
        full_name="System Admin",
        email="admin@example.com",
        password_hash=get_password_hash("password123"),
        role="admin"
    )
    db.add_all([customer, collector, admin])
    db.commit()
    db.close()

def get_token_for(email, password="password123"):
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    return res.json()["access_token"]

def test_admin_endpoints_access_control():
    seed_test_users()
    customer_token = get_token_for("customer@example.com")
    collector_token = get_token_for("collector@example.com")
    admin_token = get_token_for("admin@example.com")

    # 1. Customer forbidden from admin stats
    res = client.get("/api/v1/admin/stats", headers={"Authorization": f"Bearer {customer_token}"})
    assert res.status_code == 403

    # 2. Collector forbidden from admin stats
    res = client.get("/api/v1/admin/stats", headers={"Authorization": f"Bearer {collector_token}"})
    assert res.status_code == 403

    # 3. Admin can access stats
    res = client.get("/api/v1/admin/stats", headers={"Authorization": f"Bearer {admin_token}"})
    assert res.status_code == 200
    assert "users" in res.json()
    assert "financials" in res.json()

def test_collector_endpoints_access_control():
    seed_test_users()
    customer_token = get_token_for("customer@example.com")
    collector_token = get_token_for("collector@example.com")
    admin_token = get_token_for("admin@example.com")

    # 1. Customer forbidden from collector tasks
    res = client.get("/api/v1/collector/assigned-tasks", headers={"Authorization": f"Bearer {customer_token}"})
    assert res.status_code == 403

    # 2. Collector can access tasks
    res = client.get("/api/v1/collector/assigned-tasks", headers={"Authorization": f"Bearer {collector_token}"})
    assert res.status_code == 200
    assert isinstance(res.json(), list)

    # 3. Admin can access collector tasks
    res = client.get("/api/v1/collector/assigned-tasks", headers={"Authorization": f"Bearer {admin_token}"})
    assert res.status_code == 200

def test_admin_can_update_user_role():
    seed_test_users()
    admin_token = get_token_for("admin@example.com")
    customer_token = get_token_for("customer@example.com")

    db = TestingSessionLocal()
    target_user = db.query(User).filter(User.email == "customer@example.com").first()
    target_user_id = target_user.id
    db.close()

    # Customer cannot update roles
    res = client.patch(
        f"/api/v1/admin/users/{target_user_id}/role",
        json={"role": "collector"},
        headers={"Authorization": f"Bearer {customer_token}"}
    )
    assert res.status_code == 403

    # Admin updates role
    res = client.patch(
        f"/api/v1/admin/users/{target_user_id}/role",
        json={"role": "collector"},
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert res.status_code == 200
    assert res.json()["user"]["role"] == "collector"
