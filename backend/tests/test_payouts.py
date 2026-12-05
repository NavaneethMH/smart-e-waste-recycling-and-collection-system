"""An organization admin marks customer payments and collector incentives as paid."""
import pytest
from datetime import datetime, timezone
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.app.main import app
from backend.app.core.database import Base, get_db
from backend.app.core.security import get_password_hash
from backend.app.models.models import (
    User, Item, CollectionRequest, Purchase, Payment, CollectorIncentive,
    Organization, OrganizationEmployee
)

test_engine = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
client = TestClient(app)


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


def _login(email):
    res = client.post("/api/v1/auth/login", json={"email": email, "password": "pass1234"})
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def _sold_item(db, org, customer, collector, with_payment=True):
    """An item the customer has sold to `org`, picked up by `collector`."""
    item = Item(customer_id=customer.id, item_category="phones", item_name="Old phone",
                status="completed", selected_organization_id=org.id)
    db.add(item)
    db.flush()
    req = CollectionRequest(item_id=item.id, customer_id=customer.id, collector_id=collector.id,
                            organization_id=org.id, pickup_address="12 MG Road", status="completed")
    # Purchases from before payments were recorded have no organization or payment row
    purchase = Purchase(item_id=item.id, organization_id=org.id if with_payment else None,
                        agreed_amount=1200, customer_approval_status="approved",
                        purchase_status="completed",
                        completed_at=datetime.now(timezone.utc) if with_payment else None)
    db.add_all([req, purchase])
    db.flush()
    if with_payment:
        db.add(Payment(purchase_id=purchase.id, amount=1200, payment_status="pending"))
    incentive = CollectorIncentive(collector_id=collector.id, collection_request_id=req.id,
                                   incentive_amount=50, incentive_status="pending")
    db.add(incentive)
    db.flush()
    return item.id, purchase.id, incentive.id


@pytest.fixture
def world():
    db = TestingSessionLocal()
    pw = get_password_hash("pass1234")
    users = {
        name: User(full_name=name, email=f"{name}@payouts-wf.org", password_hash=pw, role=role)
        for name, role in [("adminA", "org_admin"), ("colA", "collector"), ("adminB", "org_admin"),
                           ("colB", "collector"), ("cust", "customer")]
    }
    db.add_all(users.values())
    org_a = Organization(name="Org A", registration_number="REG-PAY-A", contact_email="a@payouts-wf.org",
                         verification_status="verified")
    org_b = Organization(name="Org B", registration_number="REG-PAY-B", contact_email="b@payouts-wf.org",
                         verification_status="verified")
    db.add_all([org_a, org_b])
    db.flush()
    db.add_all([
        OrganizationEmployee(organization_id=org_a.id, user_id=users["adminA"].id),
        OrganizationEmployee(organization_id=org_a.id, user_id=users["colA"].id),
        OrganizationEmployee(organization_id=org_b.id, user_id=users["adminB"].id),
        OrganizationEmployee(organization_id=org_b.id, user_id=users["colB"].id),
    ])
    a = _sold_item(db, org_a, users["cust"], users["colA"])
    legacy = _sold_item(db, org_a, users["cust"], users["colA"], with_payment=False)
    b = _sold_item(db, org_b, users["cust"], users["colB"])
    db.commit()
    db.close()
    return {"a": a, "legacy": legacy, "b": b}


def test_payouts_list_only_shows_own_organization(world):
    res = client.get("/api/v1/organizations/payouts", headers=_login("adminA@payouts-wf.org"))
    assert res.status_code == 200
    body = res.json()
    assert {p["purchase_id"] for p in body["payments"]} == {world["a"][1], world["legacy"][1]}
    assert all(p["payment_status"] == "pending" for p in body["payments"])
    assert all(p["customer_name"] == "cust" for p in body["payments"])
    assert {i["incentive_id"] for i in body["incentives"]} == {world["a"][2], world["legacy"][2]}
    assert all(i["collector_name"] == "colA" for i in body["incentives"])


def test_mark_customer_payment_paid(world):
    headers = _login("adminA@payouts-wf.org")
    item_id, purchase_id, _ = world["a"]
    res = client.post(f"/api/v1/organizations/purchases/{purchase_id}/mark-paid",
                      json={"payment_method": "upi", "transaction_reference": "  UPI-778812  "}, headers=headers)
    assert res.status_code == 200
    assert res.json()["payment_status"] == "completed"
    assert res.json()["payment_method"] == "upi"
    assert res.json()["transaction_reference"] == "UPI-778812"
    assert res.json()["paid_at"] is not None

    # Paying twice is refused
    again = client.post(f"/api/v1/organizations/purchases/{purchase_id}/mark-paid", json={}, headers=headers)
    assert again.status_code == 409

    # The customer sees it as paid, in the detail and in their item list
    cust = _login("cust@payouts-wf.org")
    detail = client.get(f"/api/v1/items/{item_id}", headers=cust).json()
    assert detail["payment"]["payment_status"] == "completed"
    listed = {i["id"]: i for i in client.get("/api/v1/items/", headers=cust).json()}
    assert listed[item_id]["payment_status"] == "completed"


def test_purchase_without_payment_row_can_still_be_paid(world):
    """Purchases accepted before payments were recorded get their payment row and organization when paid."""
    headers = _login("adminA@payouts-wf.org")
    item_id, purchase_id, _ = world["legacy"]
    res = client.post(f"/api/v1/organizations/purchases/{purchase_id}/mark-paid",
                      json={"payment_method": "cash"}, headers=headers)
    assert res.status_code == 200
    assert res.json()["amount"] == 1200.0
    assert res.json()["payment_status"] == "completed"
    assert res.json()["transaction_reference"] is None

    db = TestingSessionLocal()
    purchase = db.get(Purchase, purchase_id)
    assert purchase.organization_id is not None  # filled in when paid
    db.close()

    # Another organization can't reach it through the fallback
    other = client.post(f"/api/v1/organizations/purchases/{purchase_id}/mark-paid",
                        json={}, headers=_login("adminB@payouts-wf.org"))
    assert other.status_code == 404


def test_mark_collector_incentive_paid(world):
    headers = _login("adminA@payouts-wf.org")
    incentive_id = world["a"][2]
    res = client.post(f"/api/v1/organizations/incentives/{incentive_id}/mark-paid", headers=headers)
    assert res.status_code == 200
    assert res.json()["incentive_status"] == "paid"
    assert client.post(f"/api/v1/organizations/incentives/{incentive_id}/mark-paid",
                       headers=headers).status_code == 409


def test_cannot_pay_another_organizations_records(world):
    headers = _login("adminA@payouts-wf.org")
    _, purchase_b, incentive_b = world["b"]
    assert client.post(f"/api/v1/organizations/purchases/{purchase_b}/mark-paid",
                       json={}, headers=headers).status_code == 404
    assert client.post(f"/api/v1/organizations/incentives/{incentive_b}/mark-paid",
                       headers=headers).status_code == 404


@pytest.mark.parametrize("who", ["colA@payouts-wf.org", "cust@payouts-wf.org"])
def test_only_org_admins_can_mark_paid(world, who):
    headers = _login(who)
    _, purchase_id, incentive_id = world["a"]
    assert client.get("/api/v1/organizations/payouts", headers=headers).status_code == 403
    assert client.post(f"/api/v1/organizations/purchases/{purchase_id}/mark-paid",
                       json={}, headers=headers).status_code == 403
    assert client.post(f"/api/v1/organizations/incentives/{incentive_id}/mark-paid",
                       headers=headers).status_code == 403


def test_unknown_payment_method_is_rejected(world):
    headers = _login("adminA@payouts-wf.org")
    res = client.post(f"/api/v1/organizations/purchases/{world['a'][1]}/mark-paid",
                      json={"payment_method": "crypto"}, headers=headers)
    assert res.status_code == 422
