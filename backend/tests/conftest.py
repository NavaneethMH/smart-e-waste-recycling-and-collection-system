import pytest
from backend.app.core.config import settings


@pytest.fixture(autouse=True)
def turnstile_off_by_default(monkeypatch):
    """A developer's .env may enable Turnstile; suites other than test_turnstile run without it."""
    monkeypatch.setattr(settings, "TURNSTILE_SECRET", "")
    monkeypatch.setattr(settings, "TURNSTILE_HOSTNAMES", "")
    monkeypatch.setattr(settings, "ENVIRONMENT", "development")
