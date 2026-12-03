import pytest
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials

from app.infrastructure.security.jwt import AuthenticatedUser, get_current_user, token_verifier


@pytest.mark.parametrize("role", ["ROLE_ADMIN", "ROLE_SCHOOL_MANAGER", "ROLE_CLINIC_MANAGER", "ROLE_COUNSELOR", "ROLE_PARENT"])
def test_approved_business_role_is_allowed(monkeypatch, role):
    monkeypatch.setattr(token_verifier, "verify_token", lambda token: AuthenticatedUser("user", [role]))
    credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials="signed-token")
    assert get_current_user(credentials).roles == [role]


def test_base_role_cannot_access_assessment(monkeypatch):
    monkeypatch.setattr(token_verifier, "verify_token", lambda token: AuthenticatedUser("user", ["ROLE_USER"]))
    credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials="signed-token")
    with pytest.raises(HTTPException) as denied:
        get_current_user(credentials)
    assert denied.value.status_code == 403
