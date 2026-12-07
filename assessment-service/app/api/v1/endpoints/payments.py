from datetime import datetime, timezone
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.endpoints.assessments import auth_get, child_context
from app.application.payment_gateway import DevelopmentPaymentGateway
from app.config import settings
from app.infrastructure.persistence.database import get_db_session
from app.infrastructure.persistence.models.payment import AssessmentPaymentModel, AssessmentPriceModel, DiscountModel, DiscountRedemptionModel, PaymentAttemptModel, PaymentEventModel
from app.infrastructure.persistence.repositories.profile_repo import AssessmentProfileRepository
from app.infrastructure.persistence.repositories.question_repo import QuestionRepository
from app.infrastructure.security.jwt import AuthenticatedUser, require_role, security_scheme

router = APIRouter(prefix="/assessments/payments", tags=["Assessment payments"])


class PriceInput(BaseModel):
    amount: int = Field(gt=0, le=10**12, description="Price in Iranian rials")


class DiscountInput(BaseModel):
    code: str = Field(min_length=1, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    school_id: UUID
    percent: int = Field(ge=1, le=100)
    expires_at: datetime

    @field_validator("expires_at")
    @classmethod
    def future_expiry(cls, value):
        if value.tzinfo is None or value.utcoffset() is None or value <= datetime.now(timezone.utc):
            raise ValueError("Expiry must include a timezone and be in the future")
        return value.astimezone(timezone.utc)


class PaymentInput(BaseModel):
    student_id: UUID
    discount_code: Optional[str] = Field(default=None, min_length=1, max_length=64)


class MockResult(BaseModel):
    success: bool


def payment_view(payment):
    return {"id": payment.id, "student_id": payment.student_id, "school_id": payment.school_id,
            "price": payment.price, "amount": payment.amount, "currency": "IRR",
            "discount_percent": payment.discount_percent, "status": payment.status,
            "session_id": payment.session_id, "created_at": payment.created_at, "paid_at": payment.paid_at}


def utc(value):
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


async def valid_discount(db, discount, student_id, school_id):
    if not discount or not discount.active or discount.school_id != school_id or utc(discount.expires_at) <= datetime.now(timezone.utc):
        raise HTTPException(status_code=422, detail="Discount is invalid, expired, or belongs to another school")
    used = await db.scalar(select(DiscountRedemptionModel.id).where(
        DiscountRedemptionModel.discount_id == discount.id, DiscountRedemptionModel.student_id == student_id))
    if used:
        raise HTTPException(status_code=409, detail="Student has already used this discount")


async def mark_paid(db, payment, school_id):
    if payment.school_id != school_id:
        raise HTTPException(status_code=409, detail="Student school changed; create a new payment")
    if payment.discount_id:
        discount = await db.scalar(select(DiscountModel).where(DiscountModel.id == payment.discount_id).with_for_update())
        await valid_discount(db, discount, payment.student_id, school_id)
        db.add(DiscountRedemptionModel(discount_id=discount.id, student_id=payment.student_id, payment_id=payment.id))
    payment.status = "PAID"
    payment.paid_at = datetime.now(timezone.utc)
    try:
        await db.flush()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Discount already used")


@router.put("/admin/price")
async def set_price(request: PriceInput, user: AuthenticatedUser = Depends(require_role("ADMIN")), db: AsyncSession = Depends(get_db_session)):
    price = await db.get(AssessmentPriceModel, 1)
    if not price:
        price = AssessmentPriceModel(id=1, amount=request.amount, updated_by=user.user_id)
        db.add(price)
    price.amount = request.amount
    price.updated_by = user.user_id
    price.updated_at = datetime.now(timezone.utc)
    await db.flush()
    await db.commit()
    return {"amount": price.amount, "currency": "IRR", "updated_at": price.updated_at}


@router.get("/price")
async def get_price(user: AuthenticatedUser = Depends(require_role("PARENT")), db: AsyncSession = Depends(get_db_session)):
    price = await db.get(AssessmentPriceModel, 1)
    if not price:
        raise HTTPException(status_code=503, detail="Assessment price has not been configured")
    return {"amount": price.amount, "currency": "IRR"}


@router.get("/admin/price")
async def get_admin_price(user: AuthenticatedUser = Depends(require_role("ADMIN")), db: AsyncSession = Depends(get_db_session)):
    del user
    price = await db.get(AssessmentPriceModel, 1)
    if not price:
        raise HTTPException(status_code=503, detail="Assessment price has not been configured")
    return {"amount": price.amount, "currency": "IRR"}


@router.post("/admin/discounts", status_code=201)
async def create_discount(request: DiscountInput, user: AuthenticatedUser = Depends(require_role("ADMIN")),
                          credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme), db: AsyncSession = Depends(get_db_session)):
    schools = await auth_get("/api/v1/auth/admin/organization-applications/all", credentials)
    if not isinstance(schools, list) or not any(item.get("id") == str(request.school_id) and item.get("kind") == "SCHOOL" and item.get("status") == "APPROVED" for item in schools if isinstance(item, dict)):
        raise HTTPException(status_code=422, detail="School must exist and be approved")
    discount = DiscountModel(code=request.code.upper(), school_id=str(request.school_id), percent=request.percent,
                             expires_at=request.expires_at, active=True, created_by=user.user_id)
    db.add(discount)
    try:
        await db.flush()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Discount code already exists")
    await db.commit()
    return {"id": discount.id, "code": discount.code, "school_id": discount.school_id, "percent": discount.percent, "expires_at": discount.expires_at}


@router.get("/admin/discounts")
async def list_discounts(user: AuthenticatedUser = Depends(require_role("ADMIN")), db: AsyncSession = Depends(get_db_session)):
    discounts = (await db.scalars(select(DiscountModel).order_by(DiscountModel.created_at.desc()))).all()
    return [{"id": item.id, "code": item.code, "school_id": item.school_id, "percent": item.percent,
             "expires_at": item.expires_at, "active": item.active} for item in discounts]


@router.post("", status_code=201)
async def create_payment(request: PaymentInput, user: AuthenticatedUser = Depends(require_role("PARENT")),
                         credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme), db: AsyncSession = Depends(get_db_session)):
    student_id = str(request.student_id)
    child = await child_context(student_id, credentials)
    if child.get("status") == "INACTIVE":
        raise HTTPException(status_code=409, detail="Student is inactive")
    profile = await AssessmentProfileRepository(db).get_by_code(settings.PROFILE_CODE)
    if not profile or not profile.is_active or not profile.min_age <= child["age"] <= profile.max_age:
        raise HTTPException(status_code=422, detail="No assessment is available for this child's age")
    questions = await QuestionRepository(db).get_active_questions_for_profile(profile.id)
    if not any((version := question.get_active_version()) and version.min_age <= child["age"] <= version.max_age for question in questions):
        raise HTTPException(status_code=422, detail="No approved questions are available for this child's age")
    price = await db.get(AssessmentPriceModel, 1)
    if not price:
        raise HTTPException(status_code=503, detail="Assessment price has not been configured")
    discount = None
    if request.discount_code:
        discount = await db.scalar(select(DiscountModel).where(DiscountModel.code == request.discount_code.upper()))
        await valid_discount(db, discount, student_id, child["schoolId"])
    percent = discount.percent if discount else 0
    payment = AssessmentPaymentModel(student_id=student_id, parent_id=user.user_id, school_id=child["schoolId"],
        school_name=child["schoolName"], price=price.amount, amount=(price.amount * (100 - percent) + 99) // 100,
        discount_id=discount.id if discount else None, discount_percent=percent, status="PENDING")
    db.add(payment)
    await db.flush()
    db.add(PaymentEventModel(payment_id=payment.id, event_type="ORDER_CREATED"))
    if payment.amount == 0:
        await mark_paid(db, payment, child["schoolId"])
        db.add(PaymentEventModel(payment_id=payment.id, event_type="PAID_WITH_DISCOUNT"))
    await db.commit()
    return payment_view(payment)


@router.get("/{payment_id}")
async def get_payment(payment_id: UUID, user: AuthenticatedUser = Depends(require_role("PARENT")),
                      credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme), db: AsyncSession = Depends(get_db_session)):
    payment = await db.get(AssessmentPaymentModel, str(payment_id))
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    await child_context(payment.student_id, credentials)
    return payment_view(payment)


@router.get("/children/{student_id}")
async def child_payments(student_id: UUID, user: AuthenticatedUser = Depends(require_role("PARENT")),
                         credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme), db: AsyncSession = Depends(get_db_session)):
    await child_context(str(student_id), credentials)
    payments = (await db.scalars(select(AssessmentPaymentModel).where(
        AssessmentPaymentModel.student_id == str(student_id)).order_by(AssessmentPaymentModel.created_at.desc()))).all()
    return [payment_view(payment) for payment in payments]


@router.get("/{payment_id}/attempts")
async def payment_attempts(payment_id: UUID, user: AuthenticatedUser = Depends(require_role("PARENT")),
                           credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme), db: AsyncSession = Depends(get_db_session)):
    payment = await db.get(AssessmentPaymentModel, str(payment_id))
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    await child_context(payment.student_id, credentials)
    attempts = (await db.scalars(select(PaymentAttemptModel).where(
        PaymentAttemptModel.payment_id == payment.id).order_by(PaymentAttemptModel.created_at.asc()))).all()
    return [{"id": item.id, "provider": item.provider, "status": item.status,
             "amount": item.amount, "currency": item.currency,
             "reference_id": item.provider_reference_id,
             "created_at": item.created_at, "finalized_at": item.finalized_at} for item in attempts]


@router.post("/{payment_id}/mock-result")
async def mock_result(payment_id: UUID, request: MockResult, user: AuthenticatedUser = Depends(require_role("PARENT")),
                      credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme), db: AsyncSession = Depends(get_db_session)):
    if settings.APP_ENV.lower() not in ("dev", "test") or not settings.MOCK_PAYMENT_GATEWAY_ENABLED:
        raise HTTPException(status_code=503, detail="Mock payment gateway is disabled")
    payment = await db.scalar(select(AssessmentPaymentModel).where(AssessmentPaymentModel.id == str(payment_id)).with_for_update())
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    child = await child_context(payment.student_id, credentials)
    if payment.status != "PENDING":
        raise HTTPException(status_code=409, detail="Payment is already finalized")
    attempt = PaymentAttemptModel(payment_id=payment.id, provider="development", amount=payment.amount,
                                  currency="IRR", status="PENDING")
    db.add(attempt)
    await db.flush()
    db.add(PaymentEventModel(payment_id=payment.id, attempt_id=attempt.id, event_type="ATTEMPT_CREATED"))
    if DevelopmentPaymentGateway().resolve(request.success):
        await mark_paid(db, payment, child["schoolId"])
        attempt.status = "VERIFIED"
        event_type = "PAYMENT_VERIFIED"
    else:
        payment.status = "FAILED"
        attempt.status = "FAILED"
        event_type = "PAYMENT_FAILED"
        await db.flush()
    attempt.finalized_at = datetime.now(timezone.utc)
    db.add(PaymentEventModel(payment_id=payment.id, attempt_id=attempt.id, event_type=event_type))
    await db.commit()
    return payment_view(payment)
