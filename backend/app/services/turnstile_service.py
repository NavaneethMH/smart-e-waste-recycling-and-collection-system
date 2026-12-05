"""
Cloudflare Turnstile verification for the public auth endpoints (login, sign-up).

The browser solves the widget and sends its single-use token in the
X-Turnstile-Token header; this module redeems it at Cloudflare's siteverify
endpoint before the existing handler runs.

Configuration (.env):
  TURNSTILE_SECRET     widget secret key. Unset = Turnstile off (development only).
  TURNSTILE_HOSTNAMES  comma-separated frontend hostnames the token must come from.
"""

import logging
from typing import Callable, Optional

import httpx
from fastapi import Header, HTTPException, Request, status

from backend.app.core.config import settings

logger = logging.getLogger(__name__)

SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
TOKEN_HEADER = "X-Turnstile-Token"

# Cloudflare's published dummy secrets. Their siteverify replies carry a
# placeholder hostname and no action, so those two checks are skipped for them.
# They are refused outright in production.
TEST_SECRETS = {
    "1x0000000000000000000000000000000AA",  # always passes
    "2x0000000000000000000000000000000AA",  # always fails
    "3x0000000000000000000000000000000AA",  # token already spent
}


def _forbidden(detail: str = "Human verification failed. Please complete the check and try again.") -> HTTPException:
    return HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=detail)


def _expected_hostnames() -> set[str]:
    return {h.strip() for h in settings.TURNSTILE_HOSTNAMES.split(",") if h.strip()}


def is_production() -> bool:
    return settings.ENVIRONMENT.strip().lower() == "production"


def verify_turnstile_token(token: Optional[str], action: str, remote_ip: Optional[str]) -> None:
    """Raise 403 unless the token is valid for this action and hostname. Fails closed."""
    secret = settings.TURNSTILE_SECRET.strip()
    if not secret:
        if is_production():
            # Never run production sign-in without bot protection
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Sign-in is unavailable: human verification is not configured",
            )
        return

    is_test_secret = secret in TEST_SECRETS
    if is_test_secret and is_production():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Sign-in is unavailable: human verification is misconfigured",
        )

    if not isinstance(token, str) or not token or len(token) > 2048:
        raise _forbidden("Please complete the human verification check.")

    expected_hostnames = _expected_hostnames()
    if not is_test_secret and not expected_hostnames:
        logger.error("TURNSTILE_HOSTNAMES is empty; rejecting Turnstile-protected request")
        raise _forbidden()

    form = {"secret": secret, "response": token}
    if remote_ip:
        form["remoteip"] = remote_ip

    try:
        resp = httpx.post(SITEVERIFY_URL, data=form, timeout=10.0)
        resp.raise_for_status()
        result = resp.json()
    except (httpx.HTTPError, ValueError) as exc:
        logger.warning("Turnstile siteverify call failed: %s", exc.__class__.__name__)
        raise _forbidden()

    if result.get("success") is not True:
        logger.info("Turnstile rejected token for action=%s: %s", action, result.get("error-codes"))
        raise _forbidden()

    if not is_test_secret:
        if result.get("action") != action or result.get("hostname") not in expected_hostnames:
            logger.info(
                "Turnstile action/hostname mismatch (action=%s, hostname=%s)",
                result.get("action"), result.get("hostname"),
            )
            raise _forbidden()


def require_turnstile(action: str) -> Callable[..., None]:
    """FastAPI dependency: gate an endpoint on a valid Turnstile token for `action`."""

    def dependency(
        request: Request,
        token: Optional[str] = Header(default=None, alias=TOKEN_HEADER),
    ) -> None:
        remote_ip = request.client.host if request.client else None
        verify_turnstile_token(token, action, remote_ip)

    return dependency
