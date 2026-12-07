from datetime import datetime, timezone

import pytest
from cryptography.hazmat.primitives.asymmetric import padding as rsa_padding, rsa
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat

from app import gateway as ikc
from app.config import settings


def test_purchase_envelope_contains_key_and_ciphertext_digest(monkeypatch):
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public_pem = private_key.public_key().public_bytes(Encoding.PEM, PublicFormat.SubjectPublicKeyInfo).decode()
    monkeypatch.setattr(settings, "IKC_TERMINAL_ID", "02000001")
    monkeypatch.setattr(settings, "IKC_PASS_PHRASE", "127138AAFF124578")
    monkeypatch.setattr(settings, "IKC_PUBLIC_KEY_PEM", public_pem)
    envelope = ikc.authentication_envelope(1000)
    assert len(bytes.fromhex(envelope["iv"])) == 16
    decrypted = private_key.decrypt(bytes.fromhex(envelope["data"]), rsa_padding.PKCS1v15())
    assert len(decrypted) == 48
    assert decrypted[:16] != bytes(16)
    assert decrypted[16:] != bytes(32)


@pytest.mark.asyncio
async def test_token_request_uses_guide_fields_and_rial_amount(monkeypatch):
    monkeypatch.setattr(ikc, "configured", lambda: True)
    monkeypatch.setattr(ikc, "authentication_envelope", lambda amount: {"iv": "AA", "data": "BB"})
    monkeypatch.setattr(settings, "IKC_TERMINAL_ID", "02000001")
    monkeypatch.setattr(settings, "IKC_ACCEPTOR_ID", "123456789012345")
    monkeypatch.setattr(settings, "IKC_CALLBACK_URL", "https://example.test/api/v1/payments/callback/irankish")
    calls = []

    async def fake_post(path, payload):
        calls.append((path, payload))
        return {"status": True, "responseCode": "00", "result": {
            "token": "IKC-TOKEN", "expiryTimestamp": int(datetime.now(timezone.utc).timestamp()) + 600}}

    monkeypatch.setattr(ikc, "_post", fake_post)
    result = await ikc.make_token(1000, "12345678901234567890")
    assert result.value == "IKC-TOKEN"
    assert calls[0][0] == "/api/v3/tokenization/make"
    assert calls[0][1]["request"] == {
        "transactionType": "Purchase", "terminalId": "02000001", "acceptorId": "123456789012345",
        "amount": 1000, "revertUri": settings.IKC_CALLBACK_URL,
        "requestId": "12345678901234567890", "requestTimestamp": calls[0][1]["request"]["requestTimestamp"],
    }


@pytest.mark.asyncio
async def test_confirmation_rejects_mismatched_amount(monkeypatch):
    monkeypatch.setattr(settings, "IKC_TERMINAL_ID", "02000001")

    async def fake_post(path, payload):
        assert path == "/api/v3/confirmation/purchase"
        return {"status": True, "responseCode": "00", "result": {
            "responseCode": "00", "retrievalReferenceNumber": "123456789012",
            "systemTraceAuditNumber": "123456", "amount": "999"}}

    monkeypatch.setattr(ikc, "_post", fake_post)
    with pytest.raises(ikc.IranKishError, match="CONFIRMATION_MISMATCH"):
        await ikc.confirm("TOKEN", "123456789012", "123456", 1000)


@pytest.mark.asyncio
async def test_confirmation_normalizes_short_trace(monkeypatch):
    monkeypatch.setattr(settings, "IKC_TERMINAL_ID", "02000001")
    sent = []

    async def fake_post(path, payload):
        sent.append(payload)
        return {"status": True, "responseCode": "00", "result": {
            "responseCode": "00", "retrievalReferenceNumber": "123456789012",
            "systemTraceAuditNumber": "088710", "amount": "1000"}}

    monkeypatch.setattr(ikc, "_post", fake_post)
    await ikc.confirm("TOKEN", "123456789012", "88710", 1000)
    assert sent[0]["systemTraceAuditNumber"] == "088710"
