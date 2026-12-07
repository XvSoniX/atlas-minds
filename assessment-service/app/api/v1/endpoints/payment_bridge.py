"""Internal eligibility and entitlement mirror for the independent Payment service."""
import hmac
from datetime import datetime, timezone
from uuid import UUID
from fastapi import APIRouter, Depends, Header, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from app.config import settings
from app.infrastructure.persistence.database import get_db_session
from app.infrastructure.persistence.models.payment import AssessmentPaymentModel, PaymentEventModel
from app.infrastructure.persistence.repositories.profile_repo import AssessmentProfileRepository
from app.infrastructure.persistence.repositories.question_repo import QuestionRepository

router = APIRouter(prefix="/assessments/internal", tags=["Internal payment bridge"])


def require_internal(x_internal_service_token: str | None = Header(default=None, alias="X-Internal-Service-Token")):
    if not settings.INTERNAL_SERVICE_TOKEN or not x_internal_service_token or not hmac.compare_digest(x_internal_service_token, settings.INTERNAL_SERVICE_TOKEN):
        raise HTTPException(401, "Invalid internal service token")


class Grant(BaseModel):
    id: UUID
    student_id: UUID
    parent_id: str
    school_id: str
    school_name: str
    price: int = Field(gt=0)
    amount: int = Field(ge=0)
    discount_percent: int = Field(ge=0, le=100)


@router.get("/payment-eligibility", dependencies=[Depends(require_internal)])
async def payment_eligibility(age: int = Query(ge=0, le=120), db: AsyncSession = Depends(get_db_session)):
    profile = await AssessmentProfileRepository(db).get_by_code(settings.PROFILE_CODE)
    if not profile or not profile.is_active or not profile.min_age <= age <= profile.max_age:
        raise HTTPException(422, "No assessment available for this age")
    questions = await QuestionRepository(db).get_active_questions_for_profile(profile.id)
    if not any((version := question.get_active_version()) and version.min_age <= age <= version.max_age for question in questions):
        raise HTTPException(422, "No approved questions for this age")
    return {"eligible": True}


@router.post("/payment-grants", dependencies=[Depends(require_internal)])
async def payment_grant(grant: Grant, db: AsyncSession = Depends(get_db_session)):
    if grant.amount > grant.price:
        raise HTTPException(422, "Invalid payment amount")
    existing = await db.get(AssessmentPaymentModel, str(grant.id))
    if existing:
        if existing.student_id != str(grant.student_id) or existing.amount != grant.amount or existing.status not in ("PAID", "STARTED"):
            raise HTTPException(409, "Conflicting payment grant")
        return {"id": existing.id, "status": existing.status}
    payment = AssessmentPaymentModel(id=str(grant.id), student_id=str(grant.student_id), parent_id=grant.parent_id,
        school_id=grant.school_id, school_name=grant.school_name, price=grant.price, amount=grant.amount,
        discount_id=None, discount_percent=grant.discount_percent, status="PAID", paid_at=datetime.now(timezone.utc))
    db.add(payment)
    db.add(PaymentEventModel(payment_id=payment.id, event_type="PAYMENT_GRANT_RECEIVED"))
    await db.commit()
    return {"id": payment.id, "status": payment.status}
