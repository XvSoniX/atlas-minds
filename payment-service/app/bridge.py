from uuid import UUID
import httpx
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from app.config import settings


async def auth_get(path: str, credentials: HTTPAuthorizationCredentials | None):
    if not credentials:
        raise HTTPException(401, "Missing Authorization header")
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(settings.MONOLITH_BASE_URL.rstrip("/") + path,
                                        headers={"Authorization": f"Bearer {credentials.credentials}"})
    except httpx.HTTPError as exc:
        raise HTTPException(503, "Identity service unavailable") from exc
    if response.status_code in (401, 403, 404):
        raise HTTPException(response.status_code, "Access denied or resource not found")
    if response.status_code != 200:
        raise HTTPException(503, "Identity service request failed")
    return response.json()


async def child_context(student_id: str, credentials: HTTPAuthorizationCredentials | None):
    child_id = str(UUID(student_id))
    data = await auth_get(f"/api/v1/auth/children/{child_id}/assessment-entry", credentials)
    if not isinstance(data, dict) or data.get("studentId") != child_id or not isinstance(data.get("age"), int) or not data.get("schoolId") or not data.get("schoolName"):
        raise HTTPException(503, "Invalid child response")
    return data


def internal_headers():
    if not settings.INTERNAL_SERVICE_TOKEN:
        raise HTTPException(503, "Internal service token not configured")
    return {"X-Internal-Service-Token": settings.INTERNAL_SERVICE_TOKEN}


async def assessment_eligible(age: int):
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(settings.ASSESSMENT_BASE_URL.rstrip("/") + "/api/v1/assessments/internal/payment-eligibility",
                                        params={"age": age}, headers=internal_headers())
    except httpx.HTTPError as exc:
        raise HTTPException(503, "Assessment service unavailable") from exc
    if response.status_code != 200:
        raise HTTPException(503 if response.status_code >= 500 else response.status_code, "No assessment available")


async def grant_assessment(payment) -> bool:
    body = {"id": payment.id, "student_id": payment.student_id, "parent_id": payment.parent_id,
            "school_id": payment.school_id, "school_name": payment.school_name,
            "price": payment.price, "amount": payment.amount, "discount_percent": payment.discount_percent}
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.post(settings.ASSESSMENT_BASE_URL.rstrip("/") + "/api/v1/assessments/internal/payment-grants",
                                         json=body, headers=internal_headers())
        return response.status_code == 200
    except (httpx.HTTPError, HTTPException):
        return False
