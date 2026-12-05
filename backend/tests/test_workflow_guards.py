"""
Regression tests for workflow ordering and collector access control:
- collectors may only see / inspect / hand over items they are assigned to collect
- each lifecycle step is only allowed from the correct item status, and only once
- the AI pipeline refuses to run without real weights
- unrelated keys in .env (DB_HOST, ...) do not stop the app from starting
"""
import io
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.app.main import app
from backend.app.core.database import Base, get_db
from backend.app.core.security import get_password_hash
from backend.app.models.models import (
    User, Item, Valuation, CollectionRequest, Partner, MarketplaceOffer,
    Organization
)

test_engine = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
client = TestClient(app)
PASSWORD = "pass12345"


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


def _headers(email):
    res = client.post("/api/v1/auth/login", json={"email": email, "password": PASSWORD})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.fixture
def world():
    """Customer with one item awaiting inspection, assigned to collector A (not B)."""
    db = TestingSessionLocal()
    customer = User(full_name="Cust", email="cust@example.com", password_hash=get_password_hash(PASSWORD), role="customer")
    col_a = User(full_name="Col A", email="cola@example.com", password_hash=get_password_hash(PASSWORD), role="collector")
    col_b = User(full_name="Col B", email="colb@example.com", password_hash=get_password_hash(PASSWORD), role="collector")
    partner = Partner(partner_name="Certified Recycler", partner_type="recycler", is_active=True)
    db.add_all([customer, col_a, col_b, partner])
    db.commit()

    item = Item(customer_id=customer.id, item_category="phones", item_name="Old phone", status="collection_scheduled")
    db.add(item)
    db.commit()
    db.add(Valuation(item_id=item.id, provisional_amount=900))
    db.add(CollectionRequest(item_id=item.id, customer_id=customer.id, collector_id=col_a.id,
                             pickup_address="Somewhere", status="assigned"))
    db.commit()
    ids = {"item": item.id, "customer": customer.id, "partner": partner.id}
    db.close()
    return ids


def _inspect(item_id, headers, amount=950.0):
    return client.post(
        f"/api/v1/items/{item_id}/inspect-and-finalize",
        data={"inspected_condition": "mild", "final_amount": amount, "findings": "ok"},
        headers=headers,
    )


def _set_status(item_id, new_status):
    db = TestingSessionLocal()
    db.query(Item).filter(Item.id == item_id).update({"status": new_status})
    db.commit()
    db.close()


# ---------------- Collector access control ----------------

def test_unassigned_collector_cannot_inspect(world):
    res = _inspect(world["item"], _headers("colb@example.com"))
    assert res.status_code == 403

    res = _inspect(world["item"], _headers("cola@example.com"))
    assert res.status_code == 200
    assert float(res.json()["valuation"]["final_offer_amount"]) == 950.0


def test_collector_sees_only_assigned_items(world):
    res = client.get("/api/v1/items/", headers=_headers("colb@example.com"))
    assert res.status_code == 200
    assert res.json() == []
    assert client.get(f"/api/v1/items/{world['item']}", headers=_headers("colb@example.com")).status_code == 403

    res = client.get("/api/v1/items/", headers=_headers("cola@example.com"))
    assert [i["id"] for i in res.json()] == [world["item"]]
    assert client.get(f"/api/v1/items/{world['item']}", headers=_headers("cola@example.com")).status_code == 200


def test_handover_requires_assignment_completion_and_is_single(world):
    payload = {"item_id": world["item"], "partner_id": world["partner"]}
    col_a, col_b = _headers("cola@example.com"), _headers("colb@example.com")

    # Not purchased yet
    assert client.post("/api/v1/collector/partner-handover", json=payload, headers=col_a).status_code == 409

    _set_status(world["item"], "completed")
    assert client.post("/api/v1/collector/partner-handover", json=payload, headers=col_b).status_code == 403
    assert client.post("/api/v1/collector/partner-handover", json=payload, headers=col_a).status_code == 200
    # Only once
    assert client.post("/api/v1/collector/partner-handover", json=payload, headers=col_a).status_code == 409


# ---------------- Workflow ordering ----------------

def test_inspection_only_once_and_only_when_scheduled(world):
    col_a = _headers("cola@example.com")
    assert _inspect(world["item"], col_a).status_code == 200
    assert _inspect(world["item"], col_a, amount=1.0).status_code == 409


def test_customer_decision_only_once(world):
    cust = _headers("cust@example.com")
    # Before inspection
    res = client.post(f"/api/v1/items/{world['item']}/customer-decision", data={"approved": True}, headers=cust)
    assert res.status_code == 400

    assert _inspect(world["item"], _headers("cola@example.com")).status_code == 200
    res = client.post(f"/api/v1/items/{world['item']}/customer-decision", data={"approved": True}, headers=cust)
    assert res.status_code == 200
    assert float(res.json()["purchase"]["agreed_amount"]) == 950.0

    res = client.post(f"/api/v1/items/{world['item']}/customer-decision", data={"approved": True}, headers=cust)
    assert res.status_code == 409


def test_schedule_collection_requires_assessed_item(world):
    cust = _headers("cust@example.com")
    form = {"pickup_address": "Home"}
    item_id = world["item"]

    for bad_status in ["submitted", "rejected", "completed"]:
        _set_status(item_id, bad_status)
        res = client.post(f"/api/v1/items/{item_id}/schedule-collection", data=form, headers=cust)
        assert res.status_code == 409, bad_status

    # Assessed, but an existing collection request is still open
    _set_status(item_id, "assessed")
    res = client.post(f"/api/v1/items/{item_id}/schedule-collection", data=form, headers=cust)
    assert res.status_code == 409


def test_schedule_collection_requires_offer_selection_when_offers_exist(world):
    db = TestingSessionLocal()
    db.query(CollectionRequest).delete()
    org = Organization(name="Org", registration_number="REG-1", contact_email="o@example.com",
                       verification_status="verified", is_active=True)
    db.add(org)
    db.commit()
    db.add(MarketplaceOffer(item_id=world["item"], organization_id=org.id, pricing_rule_version=1,
                            provisional_amount=100, calculation_breakdown="{}", offer_status="issued"))
    db.query(Item).filter(Item.id == world["item"]).update({"status": "assessed"})
    db.commit()
    db.close()

    res = client.post(f"/api/v1/items/{world['item']}/schedule-collection",
                      data={"pickup_address": "Home"}, headers=_headers("cust@example.com"))
    assert res.status_code == 409
    assert "Select one of the marketplace offers" in res.json()["detail"]


def test_completed_item_cannot_be_reassessed(world):
    _set_status(world["item"], "completed")
    res = client.post(
        f"/api/v1/items/{world['item']}/upload-and-assess",
        files=[("files", ("a.jpg", io.BytesIO(b"x"), "image/jpeg"))],
        headers=_headers("cust@example.com"),
    )
    assert res.status_code == 409


# ---------------- Startup / model safety ----------------

def test_pipeline_refuses_missing_weights(tmp_path):
    from ml.inference import EWasteInferencePipeline
    with pytest.raises(FileNotFoundError):
        EWasteInferencePipeline(weights_path=str(tmp_path / "missing.pth"))


def test_settings_ignore_unrelated_env_keys(tmp_path):
    from backend.app.core.config import Settings
    env = tmp_path / ".env"
    env.write_text("SECRET_KEY=" + "k" * 40 + "\nDB_HOST=localhost\nDB_USER=postgres\n", encoding="utf-8")
    s = Settings(_env_file=str(env))
    assert s.SECRET_KEY == "k" * 40
