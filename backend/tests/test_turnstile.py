"""Cloudflare Turnstile gate on login and sign-up (siteverify is mocked)."""

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.app.main import app
from backend.app.core.config import settings
from backend.app.core.database import Base, get_db
from backend.app.services import turnstile_service

engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
client = TestClient(app)

REAL_SECRET = "0x4AAAAAAA-unit-test-secret"
CUSTOMER = {"full_name": "Turnstile Tester", "email": "ts@example.com", "phone": None, "password": "Password#123"}
ORG = {
    "name": "Turnstile Recyclers", "registration_number": "TS-0001",
    "contact_email": "ts.org@example.com", "admin_full_name": "Org Admin", "admin_password": "Password#123",
}


@pytest.fixture(autouse=True)
def db():
    Base.metadata.create_all(bind=engine)

    def override():
        s = SessionLocal()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = override
    yield
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


class FakeSiteverify:
    """Stands in for httpx.post and records what was sent."""

    def __init__(self, reply=None, status=200, raise_exc=None):
        self.reply = reply or {}
        self.status = status
        self.raise_exc = raise_exc
        self.calls = []

    def __call__(self, url, data=None, timeout=None):
        self.calls.append({"url": url, "data": data})
        if self.raise_exc:
            raise self.raise_exc
        return httpx.Response(self.status, json=self.reply, request=httpx.Request("POST", url))


def enable(monkeypatch, fake, secret=REAL_SECRET, hostnames="localhost,127.0.0.1", env="development"):
    monkeypatch.setattr(settings, "TURNSTILE_SECRET", secret)
    monkeypatch.setattr(settings, "TURNSTILE_HOSTNAMES", hostnames)
    monkeypatch.setattr(settings, "ENVIRONMENT", env)
    monkeypatch.setattr(turnstile_service.httpx, "post", fake)


def ok(action, hostname="localhost"):
    return {"success": True, "action": action, "hostname": hostname}


def test_disabled_when_no_secret_in_development():
    r = client.post("/api/v1/auth/register", json=CUSTOMER)
    assert r.status_code == 201
    assert r.json()["access_token"]


def test_missing_token_is_rejected_without_calling_cloudflare(monkeypatch):
    fake = FakeSiteverify(ok("signup"))
    enable(monkeypatch, fake)
    r = client.post("/api/v1/auth/register", json=CUSTOMER)
    assert r.status_code == 403
    assert fake.calls == []


def test_valid_token_registers_and_signs_in(monkeypatch):
    fake = FakeSiteverify(ok("signup"))
    enable(monkeypatch, fake)
    r = client.post("/api/v1/auth/register", json=CUSTOMER, headers={"X-Turnstile-Token": "tok-1"})
    assert r.status_code == 201
    body = r.json()
    assert body["email"] == CUSTOMER["email"] and body["access_token"]
    assert fake.calls[0]["url"] == turnstile_service.SITEVERIFY_URL
    assert fake.calls[0]["data"]["secret"] == REAL_SECRET
    assert fake.calls[0]["data"]["response"] == "tok-1"


def test_failed_verification_blocks_login(monkeypatch):
    fake = FakeSiteverify({"success": False, "error-codes": ["timeout-or-duplicate"]})
    enable(monkeypatch, fake)
    r = client.post("/api/v1/auth/login", json={"email": "x@example.com", "password": "Password#123"},
                    headers={"X-Turnstile-Token": "replayed"})
    assert r.status_code == 403


@pytest.mark.parametrize("reply", [ok("signup"), ok("login", hostname="evil.example")])
def test_wrong_action_or_hostname_is_rejected(monkeypatch, reply):
    enable(monkeypatch, FakeSiteverify(reply))
    r = client.post("/api/v1/auth/login", json={"email": "x@example.com", "password": "Password#123"},
                    headers={"X-Turnstile-Token": "tok"})
    assert r.status_code == 403


def test_cloudflare_outage_fails_closed(monkeypatch):
    enable(monkeypatch, FakeSiteverify(raise_exc=httpx.ConnectTimeout("down")))
    r = client.post("/api/v1/auth/register", json=CUSTOMER, headers={"X-Turnstile-Token": "tok"})
    assert r.status_code == 403


def test_org_signup_uses_its_own_action_and_returns_session(monkeypatch):
    enable(monkeypatch, FakeSiteverify(ok("org_signup")))
    r = client.post("/api/v1/organizations/register", json=ORG, headers={"X-Turnstile-Token": "tok"})
    assert r.status_code == 201
    body = r.json()
    assert body["verification_status"] == "pending"
    assert body["user"]["role"] == "org_admin" and body["access_token"]


def test_production_refuses_to_run_without_secret(monkeypatch):
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    r = client.post("/api/v1/auth/login", json={"email": "x@example.com", "password": "Password#123"})
    assert r.status_code == 503


def test_production_refuses_cloudflare_test_secret(monkeypatch):
    enable(monkeypatch, FakeSiteverify(ok("login")), secret="1x0000000000000000000000000000000AA", env="production")
    r = client.post("/api/v1/auth/login", json={"email": "x@example.com", "password": "Password#123"},
                    headers={"X-Turnstile-Token": "tok"})
    assert r.status_code == 503
