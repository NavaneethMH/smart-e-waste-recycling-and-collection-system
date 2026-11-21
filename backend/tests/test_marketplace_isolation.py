import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from datetime import datetime, timezone

from backend.app.main import app
from backend.app.core.database import Base, get_db
from backend.app.core.security import get_password_hash, create_access_token
from backend.app.models.models import (
    User, Item, Organization, OrganizationEmployee, OrganizationPricingRule,
    MarketplaceOffer, CollectionRequest
)

# Use isolated in-memory SQLite with StaticPool so all connections share the same DB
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


def create_token(user: User) -> str:
    return create_access_token(data={"sub": user.id, "role": user.role})


def test_organization_registration_and_admin_verification():
    """
    Test public organization registration creating both Org and Org Admin,
    followed by Platform Admin approval/verification.
    """
    db = TestingSessionLocal()
    # 1. Platform Admin user
    plat_admin = User(
        full_name="Platform Superadmin",
        email="superadmin@platform.com",
        password_hash=get_password_hash("AdminPass123!"),
        role="admin"
    )
    db.add(plat_admin)
    db.commit()
    admin_token = create_token(plat_admin)

    # 2. Public register Organization A
    reg_payload = {
        "name": "GreenTech Recyclers",
        "registration_number": "REG-GTR-1001",
        "contact_email": "admin@greentech.org",
        "phone": "+919988776655",
        "address": "Eco Industrial Hub, Bangalore",
        "admin_full_name": "Ramesh Kumar",
        "admin_password": "OrgPassword123!"
    }
    res = client.post("/api/v1/organizations/register", json=reg_payload)
    assert res.status_code == 201
    org_data = res.json()
    assert org_data["name"] == "GreenTech Recyclers"
    assert org_data["verification_status"] == "pending"
    assert org_data["is_active"] is True
    org_id = org_data["id"]

    # Verify duplicate registration rejection
    dup_res = client.post("/api/v1/organizations/register", json=reg_payload)
    assert dup_res.status_code == 409

    # 3. Org Admin cannot manage pricing rules while pending
    admin_user = db.query(User).filter(User.email == "admin@greentech.org").first()
    org_admin_token = create_token(admin_user)

    rule_payload = {
        "item_category": "phones",
        "condition": "good",
        "base_rate": 2500.0,
        "rate_unit": "per_item",
        "margin_percentage": 5.0
    }
    denied_res = client.post(
        "/api/v1/organizations/pricing-rules",
        json=rule_payload,
        headers={"Authorization": f"Bearer {org_admin_token}"}
    )
    assert denied_res.status_code == 403
    assert "must be verified" in denied_res.json()["detail"]

    # 4. Platform Admin approves organization
    verify_res = client.patch(
        f"/api/v1/organizations/{org_id}/verification",
        json={"verification_status": "verified"},
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert verify_res.status_code == 200
    assert verify_res.json()["verification_status"] == "verified"

    # 5. Org Admin can now create pricing rules
    rule_res = client.post(
        "/api/v1/organizations/pricing-rules",
        json=rule_payload,
        headers={"Authorization": f"Bearer {org_admin_token}"}
    )
    assert rule_res.status_code == 201
    assert rule_res.json()["version"] == 1
    assert rule_res.json()["base_rate"] == 2500.0


def test_strict_one_organization_employee_binding():
    """
    Enforce that an employee cannot belong to more than one organization.
    """
    db = TestingSessionLocal()
    # Create two organizations
    org_a = Organization(
        name="Org Alpha",
        registration_number="REG-ALPHA-01",
        contact_email="admin@alpha.org",
        verification_status="verified",
        is_active=True
    )
    org_b = Organization(
        name="Org Beta",
        registration_number="REG-BETA-02",
        contact_email="admin@beta.org",
        verification_status="verified",
        is_active=True
    )
    db.add_all([org_a, org_b])
    db.commit()

    admin_a = User(full_name="Admin A", email="admin@alpha.org", password_hash=get_password_hash("pass123"), role="org_admin")
    admin_b = User(full_name="Admin B", email="admin@beta.org", password_hash=get_password_hash("pass123"), role="org_admin")
    db.add_all([admin_a, admin_b])
    db.commit()

    emp_a = OrganizationEmployee(organization_id=org_a.id, user_id=admin_a.id, designation="Admin")
    emp_b = OrganizationEmployee(organization_id=org_b.id, user_id=admin_b.id, designation="Admin")
    db.add_all([emp_a, emp_b])
    db.commit()

    token_a = create_token(admin_a)
    token_b = create_token(admin_b)

    # Org A adds a collector
    add_res = client.post(
        "/api/v1/organizations/employees",
        json={
            "full_name": "Collector One",
            "email": "collector1@alpha.org",
            "password": "Password123!",
            "employee_code": "COL-001"
        },
        headers={"Authorization": f"Bearer {token_a}"}
    )
    assert add_res.status_code == 201
    collector_id = add_res.json()["user_id"]

    # Org B attempts to add the same email -> rejected 409
    dup_res = client.post(
        "/api/v1/organizations/employees",
        json={
            "full_name": "Collector One Imposter",
            "email": "collector1@alpha.org",
            "password": "Password123!",
            "employee_code": "COL-BETA-01"
        },
        headers={"Authorization": f"Bearer {token_b}"}
    )
    assert dup_res.status_code == 409


def test_cross_tenant_pricing_and_employee_isolation():
    """
    Ensure Org A cannot read or modify Org B's pricing rules, employees, or offers.
    """
    db = TestingSessionLocal()
    org_a = Organization(name="Tenant Alpha", registration_number="T-A-1", contact_email="a@tenant.com", verification_status="verified", is_active=True)
    org_b = Organization(name="Tenant Beta", registration_number="T-B-2", contact_email="b@tenant.com", verification_status="verified", is_active=True)
    db.add_all([org_a, org_b])
    db.commit()

    user_a = User(full_name="Admin A", email="a@tenant.com", password_hash=get_password_hash("pass123"), role="org_admin")
    user_b = User(full_name="Admin B", email="b@tenant.com", password_hash=get_password_hash("pass123"), role="org_admin")
    db.add_all([user_a, user_b])
    db.commit()

    emp_a = OrganizationEmployee(organization_id=org_a.id, user_id=user_a.id)
    emp_b = OrganizationEmployee(organization_id=org_b.id, user_id=user_b.id)
    db.add_all([emp_a, emp_b])

    # Rule for Org A
    rule_a = OrganizationPricingRule(
        organization_id=org_a.id,
        item_category="phones",
        condition="good",
        base_rate=3000.0,
        version=1,
        effective_from=datetime.now(timezone.utc).date()
    )
    # Rule for Org B
    rule_b = OrganizationPricingRule(
        organization_id=org_b.id,
        item_category="phones",
        condition="good",
        base_rate=4500.0,
        version=1,
        effective_from=datetime.now(timezone.utc).date()
    )
    db.add_all([rule_a, rule_b])
    db.commit()

    token_a = create_token(user_a)
    token_b = create_token(user_b)

    # 1. Tenant A lists pricing rules: should see ONLY rule_a (3000.0), NOT rule_b (4500.0)
    res_a = client.get("/api/v1/organizations/pricing-rules", headers={"Authorization": f"Bearer {token_a}"})
    assert res_a.status_code == 200
    rules_data_a = res_a.json()
    assert len(rules_data_a) == 1
    assert rules_data_a[0]["base_rate"] == 3000.0
    assert rules_data_a[0]["organization_id"] == org_a.id

    # 2. Tenant B lists pricing rules: should see ONLY rule_b (4500.0)
    res_b = client.get("/api/v1/organizations/pricing-rules", headers={"Authorization": f"Bearer {token_b}"})
    assert res_b.status_code == 200
    rules_data_b = res_b.json()
    assert len(rules_data_b) == 1
    assert rules_data_b[0]["base_rate"] == 4500.0
    assert rules_data_b[0]["organization_id"] == org_b.id

    # 3. Customer role is completely forbidden from accessing organization pricing rules
    customer = User(full_name="Regular Customer", email="cust@example.com", password_hash=get_password_hash("pass123"), role="customer")
    db.add(customer)
    db.commit()
    cust_token = create_token(customer)

    cust_res = client.get("/api/v1/organizations/pricing-rules", headers={"Authorization": f"Bearer {cust_token}"})
    assert cust_res.status_code == 403


def test_pricing_rule_versioning_and_immutability():
    """
    Test version incrementing for (organization_id, item_category, condition).
    """
    db = TestingSessionLocal()
    org = Organization(name="Pricing Tech", registration_number="PT-01", contact_email="admin@pricing.com", verification_status="verified", is_active=True)
    db.add(org)
    db.commit()

    user = User(full_name="Pricing Admin", email="admin@pricing.com", password_hash=get_password_hash("pass123"), role="org_admin")
    db.add(user)
    db.commit()

    emp = OrganizationEmployee(organization_id=org.id, user_id=user.id)
    db.add(emp)
    db.commit()

    token = create_token(user)

    # Version 1
    v1_res = client.post(
        "/api/v1/organizations/pricing-rules",
        json={"item_category": "computers", "condition": "good", "base_rate": 8000.0, "margin_percentage": 10.0},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert v1_res.status_code == 201
    assert v1_res.json()["version"] == 1
    assert v1_res.json()["is_active"] is True

    # Version 2
    v2_res = client.post(
        "/api/v1/organizations/pricing-rules",
        json={"item_category": "computers", "condition": "good", "base_rate": 8500.0, "margin_percentage": 8.0},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert v2_res.status_code == 201
    assert v2_res.json()["version"] == 2
    assert v2_res.json()["is_active"] is True

    # Check that Version 1 has been archived (is_active=False)
    list_res = client.get("/api/v1/organizations/pricing-rules", headers={"Authorization": f"Bearer {token}"})
    assert list_res.status_code == 200
    all_rules = list_res.json()
    assert len(all_rules) == 2
    # Ordered by version desc
    assert all_rules[0]["version"] == 2
    assert all_rules[0]["is_active"] is True
    assert all_rules[1]["version"] == 1
    assert all_rules[1]["is_active"] is False


def test_transactional_offer_selection_and_rejection():
    """
    Test customer viewing multiple competing marketplace offers and selecting one.
    Asserts:
    1. Selected offer status -> 'selected'
    2. Competing offers -> 'rejected'
    3. Item.selected_organization_id updated
    4. Another customer cannot select or view another customer's offers
    """
    db = TestingSessionLocal()

    # Create 2 Organizations
    org_1 = Organization(name="Recycler 1", registration_number="R-1", contact_email="r1@org.com", verification_status="verified", is_active=True)
    org_2 = Organization(name="Recycler 2", registration_number="R-2", contact_email="r2@org.com", verification_status="verified", is_active=True)
    db.add_all([org_1, org_2])
    db.commit()

    # Create Customer 1 and Customer 2
    cust_1 = User(full_name="Alice Customer", email="alice@test.com", password_hash=get_password_hash("pass123"), role="customer")
    cust_2 = User(full_name="Bob Customer", email="bob@test.com", password_hash=get_password_hash("pass123"), role="customer")
    db.add_all([cust_1, cust_2])
    db.commit()

    token_alice = create_token(cust_1)
    token_bob = create_token(cust_2)

    # Item owned by Alice
    item = Item(customer_id=cust_1.id, item_category="phones", item_name="Old iPhone X", status="assessed")
    db.add(item)
    db.commit()

    # Competing Marketplace Offers
    offer_1 = MarketplaceOffer(
        item_id=item.id,
        organization_id=org_1.id,
        pricing_rule_version=1,
        provisional_amount=3200.0,
        calculation_breakdown='{"base_rate": 3000, "bonus": 200}',
        offer_status="issued"
    )
    offer_2 = MarketplaceOffer(
        item_id=item.id,
        organization_id=org_2.id,
        pricing_rule_version=1,
        provisional_amount=3500.0,
        calculation_breakdown='{"base_rate": 3500, "bonus": 0}',
        offer_status="issued"
    )
    db.add_all([offer_1, offer_2])
    db.commit()

    # Bob attempts to view Alice's offers -> 403 Forbidden
    bob_view = client.get(f"/api/v1/items/{item.id}/offers", headers={"Authorization": f"Bearer {token_bob}"})
    assert bob_view.status_code == 403

    # Alice views her offers -> 2 offers visible
    alice_view = client.get(f"/api/v1/items/{item.id}/offers", headers={"Authorization": f"Bearer {token_alice}"})
    assert alice_view.status_code == 200
    offers = alice_view.json()
    assert len(offers) == 2

    # Bob attempts to select offer 2 -> 403 Forbidden
    bob_select = client.post(
        f"/api/v1/items/{item.id}/select-offer",
        json={"offer_id": offer_2.id},
        headers={"Authorization": f"Bearer {token_bob}"}
    )
    assert bob_select.status_code == 403

    # Alice selects Offer 2 (higher offer from Recycler 2)
    alice_select = client.post(
        f"/api/v1/items/{item.id}/select-offer",
        json={"offer_id": offer_2.id},
        headers={"Authorization": f"Bearer {token_alice}"}
    )
    assert alice_select.status_code == 200
    select_data = alice_select.json()
    assert select_data["success"] is True
    assert select_data["selected_offer_id"] == offer_2.id
    assert select_data["organization_id"] == org_2.id

    # Verify DB state
    db.expire_all()
    off_1_db = db.query(MarketplaceOffer).filter(MarketplaceOffer.id == offer_1.id).first()
    off_2_db = db.query(MarketplaceOffer).filter(MarketplaceOffer.id == offer_2.id).first()
    item_db = db.query(Item).filter(Item.id == item.id).first()

    assert off_2_db.offer_status == "selected"
    assert off_1_db.offer_status == "rejected"
    assert item_db.selected_organization_id == org_2.id
    assert item_db.status == "offer_selected"


def test_collector_assignment_boundaries():
    """
    Ensure an Org Admin can assign only their own collectors to won collection requests.
    """
    db = TestingSessionLocal()
    org_1 = Organization(name="Recycler Org 1", registration_number="RO-1", contact_email="ro1@org.com", verification_status="verified", is_active=True)
    org_2 = Organization(name="Recycler Org 2", registration_number="RO-2", contact_email="ro2@org.com", verification_status="verified", is_active=True)
    db.add_all([org_1, org_2])
    db.commit()

    # Admins
    admin_1 = User(full_name="Admin 1", email="admin1@ro.com", password_hash=get_password_hash("pass"), role="org_admin")
    admin_2 = User(full_name="Admin 2", email="admin2@ro.com", password_hash=get_password_hash("pass"), role="org_admin")
    # Collectors
    collector_1 = User(full_name="Collector 1", email="col1@ro.com", password_hash=get_password_hash("pass"), role="collector")
    collector_2 = User(full_name="Collector 2", email="col2@ro.com", password_hash=get_password_hash("pass"), role="collector")
    # Customer
    customer = User(full_name="Customer", email="c@test.com", password_hash=get_password_hash("pass"), role="customer")
    db.add_all([admin_1, admin_2, collector_1, collector_2, customer])
    db.commit()

    emp_adm1 = OrganizationEmployee(organization_id=org_1.id, user_id=admin_1.id)
    emp_adm2 = OrganizationEmployee(organization_id=org_2.id, user_id=admin_2.id)
    emp_col1 = OrganizationEmployee(organization_id=org_1.id, user_id=collector_1.id)
    emp_col2 = OrganizationEmployee(organization_id=org_2.id, user_id=collector_2.id)
    db.add_all([emp_adm1, emp_adm2, emp_col1, emp_col2])
    db.commit()

    token_admin_1 = create_token(admin_1)

    # Item & Collection Request for Org 1
    item = Item(customer_id=customer.id, item_category="phones", item_name="Phone X", selected_organization_id=org_1.id)
    db.add(item)
    db.commit()

    col_req = CollectionRequest(
        item_id=item.id,
        customer_id=customer.id,
        pickup_address="123 Eco St",
        organization_id=org_1.id,
        status="requested"
    )
    db.add(col_req)
    db.commit()

    # Org Admin 1 attempts to assign Collector 2 (who belongs to Org 2) -> 403 Forbidden
    cross_assign = client.post(
        "/api/v1/organizations/assign-collector",
        json={"collection_request_id": col_req.id, "collector_user_id": collector_2.id},
        headers={"Authorization": f"Bearer {token_admin_1}"}
    )
    assert cross_assign.status_code == 403
    assert "does not belong to your organization" in cross_assign.json()["detail"]

    # Org Admin 1 assigns Collector 1 (valid) -> 200 OK
    valid_assign = client.post(
        "/api/v1/organizations/assign-collector",
        json={"collection_request_id": col_req.id, "collector_user_id": collector_1.id},
        headers={"Authorization": f"Bearer {token_admin_1}"}
    )
    assert valid_assign.status_code == 200
    assert valid_assign.json()["status"] == "assigned"
    assert valid_assign.json()["collector_id"] == collector_1.id


def test_organization_offers_authorization_and_tenant_isolation():
    """
    Test authorization for GET /api/v1/organizations/offers:
    1. Organization admin can access their own organization's offers.
    2. Collectors receive HTTP 403.
    3. Users from another organization cannot see offers from the first organization.
    """
    db = TestingSessionLocal()

    # 1. Setup two organizations
    org_1 = Organization(
        name="Org Alpha Recyclers",
        registration_number="REG-ALPHA-OFFERS",
        contact_email="admin@alpha-offers.org",
        verification_status="verified",
        is_active=True
    )
    org_2 = Organization(
        name="Org Beta Recyclers",
        registration_number="REG-BETA-OFFERS",
        contact_email="admin@beta-offers.org",
        verification_status="verified",
        is_active=True
    )
    db.add_all([org_1, org_2])
    db.commit()

    # 2. Setup users: OrgAdmin 1, Collector 1 (both Org 1), OrgAdmin 2 (Org 2), Customer
    admin_1 = User(full_name="Admin One", email="admin1@alpha-offers.org", password_hash=get_password_hash("pass1"), role="org_admin")
    collector_1 = User(full_name="Collector One", email="col1@alpha-offers.org", password_hash=get_password_hash("pass1"), role="collector")
    admin_2 = User(full_name="Admin Two", email="admin2@beta-offers.org", password_hash=get_password_hash("pass2"), role="org_admin")
    customer = User(full_name="Cust User", email="cust@testoffers.org", password_hash=get_password_hash("pass3"), role="customer")
    db.add_all([admin_1, collector_1, admin_2, customer])
    db.commit()

    # Bind employees
    emp_adm1 = OrganizationEmployee(organization_id=org_1.id, user_id=admin_1.id)
    emp_col1 = OrganizationEmployee(organization_id=org_1.id, user_id=collector_1.id)
    emp_adm2 = OrganizationEmployee(organization_id=org_2.id, user_id=admin_2.id)
    db.add_all([emp_adm1, emp_col1, emp_adm2])
    db.commit()

    token_admin_1 = create_token(admin_1)
    token_collector_1 = create_token(collector_1)
    token_admin_2 = create_token(admin_2)
    token_customer = create_token(customer)

    # 3. Create items and marketplace offers
    item = Item(customer_id=customer.id, item_category="laptops", item_name="ThinkPad T480")
    db.add(item)
    db.commit()

    offer_org_1 = MarketplaceOffer(
        item_id=item.id,
        organization_id=org_1.id,
        pricing_rule_version=1,
        provisional_amount=15000.0,
        calculation_breakdown='{"base_rate": 15000.0, "rate_unit": "per_unit"}',
        offer_status="issued"
    )
    offer_org_2 = MarketplaceOffer(
        item_id=item.id,
        organization_id=org_2.id,
        pricing_rule_version=1,
        provisional_amount=16500.0,
        calculation_breakdown='{"base_rate": 16500.0, "rate_unit": "per_unit"}',
        offer_status="issued"
    )
    db.add_all([offer_org_1, offer_org_2])
    db.commit()

    # Test 1: Org Admin 1 accesses their own organization's offers -> HTTP 200 and only Org 1's offers
    res_admin_1 = client.get(
        "/api/v1/organizations/offers",
        headers={"Authorization": f"Bearer {token_admin_1}"}
    )
    assert res_admin_1.status_code == 200, f"Expected 200, got {res_admin_1.status_code}: {res_admin_1.text}"
    offers_1 = res_admin_1.json()
    assert len(offers_1) == 1
    assert offers_1[0]["id"] == offer_org_1.id
    assert offers_1[0]["organization_id"] == org_1.id
    assert offers_1[0]["provisional_amount"] == 15000.0

    # Test 2: Collector from Org 1 tries to access /organizations/offers -> HTTP 403 Forbidden
    res_collector = client.get(
        "/api/v1/organizations/offers",
        headers={"Authorization": f"Bearer {token_collector_1}"}
    )
    assert res_collector.status_code == 403, f"Expected 403 for collector, got {res_collector.status_code}: {res_collector.text}"

    # Test 3: Org Admin 2 accesses /organizations/offers -> sees ONLY Org 2's offers (tenant isolation)
    res_admin_2 = client.get(
        "/api/v1/organizations/offers",
        headers={"Authorization": f"Bearer {token_admin_2}"}
    )
    assert res_admin_2.status_code == 200
    offers_2 = res_admin_2.json()
    assert len(offers_2) == 1
    assert offers_2[0]["id"] == offer_org_2.id
    assert offers_2[0]["organization_id"] == org_2.id
    # Org 2 never sees Org 1's offers
    assert all(o["organization_id"] != org_1.id for o in offers_2)

    # Test 4: Customer user tries to access /organizations/offers -> HTTP 403 Forbidden
    res_customer = client.get(
        "/api/v1/organizations/offers",
        headers={"Authorization": f"Bearer {token_customer}"}
    )
    assert res_customer.status_code == 403

