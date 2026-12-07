"""Iran Kish v3 purchase API, as described in IPG Technical Guide V9."""
import hashlib
import os
import re
import time
from pathlib import Path
from urllib.parse import urlparse
from dataclasses import dataclass
from datetime import datetime, timezone

import httpx
from cryptography.hazmat.primitives import padding as symmetric_padding
from cryptography.hazmat.primitives.asymmetric import padding as rsa_padding
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
from cryptography.hazmat.primitives.serialization import load_pem_public_key

from app.config import settings

BASE_URL = "https://ikc.shaparak.ir"
PAYMENT_URL = BASE_URL + "/iuiv3/IPG/Index/"


class IranKishError(Exception):
    def __init__(self, code: str):
        self.code = code
        super().__init__(code)


@dataclass(frozen=True)
class KishToken:
    value: str
    expires_at: datetime


def configured() -> bool:
    callback = urlparse(settings.IKC_CALLBACK_URL)
    return_url = urlparse(settings.IKC_RETURN_URL)
    urls_ok = all(url.scheme == "https" and url.hostname for url in (callback, return_url))
    return bool(urls_ok and all((settings.IKC_TERMINAL_ID, settings.IKC_ACCEPTOR_ID,
                settings.IKC_PASS_PHRASE, settings.IKC_PUBLIC_KEY_PEM or settings.IKC_PUBLIC_KEY_PATH)))


def authentication_envelope(amount: int) -> dict[str, str]:
    """AES-128-CBC/PKCS7, SHA256(ciphertext), RSA PKCS#1 v1.5 envelope."""
    terminal = settings.IKC_TERMINAL_ID
    phrase = settings.IKC_PASS_PHRASE
    if not re.fullmatch(r"[0-9]{8}", terminal) or not re.fullmatch(r"[0-9A-Fa-f]{16}", phrase):
        raise IranKishError("INVALID_MERCHANT_CONFIG")
    if amount < 1000 or amount > 999_999_999_999:
        raise IranKishError("INVALID_AMOUNT")
    base = terminal + phrase + f"{amount:012d}" + "00"
    key, iv = os.urandom(16), os.urandom(16)
    padder = symmetric_padding.PKCS7(128).padder()
    padded = padder.update(bytes.fromhex(base)) + padder.finalize()
    encryptor = Cipher(algorithms.AES(key), modes.CBC(iv)).encryptor()
    ciphertext = encryptor.update(padded) + encryptor.finalize()
    payload = key + hashlib.sha256(ciphertext).digest()
    try:
        pem = settings.IKC_PUBLIC_KEY_PEM.replace("\\n", "\n") or Path(settings.IKC_PUBLIC_KEY_PATH).read_text(encoding="ascii")
        public_key = load_pem_public_key(pem.encode("ascii"))
        encrypted = public_key.encrypt(payload, rsa_padding.PKCS1v15())
    except (ValueError, TypeError, AttributeError, OSError) as exc:
        raise IranKishError("INVALID_PUBLIC_KEY") from exc
    return {"iv": iv.hex().upper(), "data": encrypted.hex().upper()}


async def _post(path: str, payload: dict) -> dict:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(BASE_URL + path, json=payload)
            response.raise_for_status()
            result = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise IranKishError("PROVIDER_UNAVAILABLE") from exc
    if not isinstance(result, dict):
        raise IranKishError("INVALID_PROVIDER_RESPONSE")
    return result


async def make_token(amount: int, request_id: str) -> KishToken:
    if not configured() or not re.fullmatch(r"[0-9]{15}", settings.IKC_ACCEPTOR_ID):
        raise IranKishError("NOT_CONFIGURED")
    body = {"authenticationEnvelope": authentication_envelope(amount), "request": {
        "transactionType": "Purchase", "terminalId": settings.IKC_TERMINAL_ID,
        "acceptorId": settings.IKC_ACCEPTOR_ID, "amount": amount,
        "revertUri": settings.IKC_CALLBACK_URL, "requestId": request_id,
        "requestTimestamp": int(time.time()),
    }}
    result = await _post("/api/v3/tokenization/make", body)
    token = (result.get("result") or {}).get("token")
    expiry = (result.get("result") or {}).get("expiryTimestamp")
    if result.get("status") is not True or str(result.get("responseCode")) != "00" or not isinstance(token, str) or not token or len(token) > 48 or not isinstance(expiry, int):
        raise IranKishError(str(result.get("responseCode") or "TOKEN_REJECTED"))
    if expiry <= time.time():
        raise IranKishError("EXPIRED_TOKEN")
    return KishToken(token, datetime.fromtimestamp(expiry, timezone.utc))


async def confirm(token: str, reference: str, trace: str, amount: int) -> None:
    result = await _post("/api/v3/confirmation/purchase", {
        "terminalId": settings.IKC_TERMINAL_ID,
        "retrievalReferenceNumber": reference,
        "systemTraceAuditNumber": trace.zfill(6),
        "tokenIdentity": token,
    })
    detail = result.get("result") or {}
    if result.get("status") is not True or str(result.get("responseCode")) != "00" or str(detail.get("responseCode")) != "00":
        raise IranKishError(str(result.get("responseCode") or "CONFIRMATION_FAILED"))
    if str(detail.get("retrievalReferenceNumber")) != reference or str(detail.get("systemTraceAuditNumber") or "").zfill(6) != trace.zfill(6) or not str(detail.get("amount", "")).isdigit() or int(detail["amount"]) != amount:
        raise IranKishError("CONFIRMATION_MISMATCH")


async def inquire(token: str | None = None, request_id: str | None = None) -> dict:
    if not token and not request_id:
        raise IranKishError("MISSING_INQUIRY_ID")
    body = {
        "passPhrase": settings.IKC_PASS_PHRASE,
        "terminalId": settings.IKC_TERMINAL_ID,
        "findOption": 2 if token else 3,
    }
    body["tokenIdentity" if token else "requestId"] = token or request_id
    return await _post("/api/v3/inquiry/single", body)
