"""Audience must be the configured atlasminds value. A token for any other audience is rejected."""

import uuid
from datetime import datetime, timedelta, timezone

import jwt
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import HTTPException

from app.config import settings
from app.infrastructure.security.jwt import TokenVerifier


def _key_pair():
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    private_pem = private_key.private_bytes(
        serialization.Encoding.PEM,
        serialization.PrivateFormat.PKCS8,
        serialization.NoEncryption(),
    )
    public_pem = private_key.public_key().public_bytes(
        serialization.Encoding.PEM,
        serialization.PublicFormat.SubjectPublicKeyInfo,
    )
    return private_pem, public_pem


def _token(private_pem: bytes, audience: str) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {
            "sub": str(uuid.uuid4()),
            "iss": "http://localhost:8081",
            "aud": audience,
            "iat": now,
            "exp": now + timedelta(minutes=5),
            "roles": ["ROLE_USER"],
        },
        private_pem,
        algorithm="RS256",
    )


def test_configured_audience_is_accepted_and_any_other_is_rejected(tmp_path, monkeypatch):
    private_pem, public_pem = _key_pair()
    public_path = tmp_path / "public.pem"
    public_path.write_bytes(public_pem)

    monkeypatch.setattr(settings, "JWT_PUBLIC_KEY_PATH", str(public_path))
    monkeypatch.setattr(settings, "JWT_ISSUER", "http://localhost:8081")
    monkeypatch.setattr(settings, "JWT_AUDIENCE", "atlasminds")
    monkeypatch.setattr(settings, "JWT_ALGORITHM", "RS256")

    verifier = TokenVerifier()
    accepted = verifier.verify_token(_token(private_pem, "atlasminds"))
    assert accepted.user_id

    with pytest.raises(HTTPException) as rejected:
        verifier.verify_token(_token(private_pem, "zango"))
    assert rejected.value.status_code == 401
