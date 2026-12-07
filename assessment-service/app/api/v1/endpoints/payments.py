from datetime import datetime, timezone
from typing import Literal, Optional
from uuid import UUID, uuid4
from urllib.parse import urlencode

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import RedirectResponse
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, Field, field_validator, model_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.endpoints.assessments import auth_get, child_context
from app.application.payment_gateway import DevelopmentPaymentGateway
from app.application import irankish_gateway as ikc
from app.config import settings
from app.infrastructure.persistence.database import get_db_session
from app.infrastructure.persistence.models.payment import AssessmentPaymentModel, AssessmentPriceModel, DiscountModel, DiscountRedemptionModel, PaymentAttemptModel, PaymentEventModel
from app.infrastructure.persistence.repositories.profile_repo import AssessmentProfileRepository
from app.infrastructure.persistence.repositories.question_repo import QuestionRepository
from app.infrastructure.security.jwt import AuthenticatedUser, require_role, security_scheme

router = APIRouter(prefix="/assessments/payments", tags=["Assessment payments"])

_PERSIAN_DIGITS = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789")


def normalize_digits(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = value.strip().translate(_PERSIAN_DIGITS)
    return cleaned or None


class PriceInput(BaseModel):
    amount: int = Field(gt=0, le=10**12, description="Price in Iranian rials")


class DiscountInput(BaseModel):
    code: str = Field(min_length=1, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    title: Optional[str] = Field(default=None, max_length=200)
    scope: Literal["SCHOOL", "INDIVIDUAL", "GLOBAL"] = "SCHOOL"
    school_id: Optional[UUID] = None
    target_national_id: Optional[str] = Field(default=None, max_length=16)
    target_mobile: Optional[str] = Field(default=None, max_length=16)
    max_uses: Optional[int] = Field(default=None, ge=1)
    percent: int = Field(ge=1, le=100)
    expires_at: datetime
    active: bool = True

    @field_validator("expires_at")
    @classmethod
    def future_expiry(cls, value):
        if value.tzinfo is None or value.utcoffset() is None or value <= datetime.now(timezone.utc):
            raise ValueError("Expiry must include a timezone and be in the future")
        return value.astimezone(timezone.utc)

    @model_validator(mode="after")
    def validate_scope_targets(self):
        self.title = self.title.strip() or None if self.title else None
        self.target_national_id = normalize_digits(self.target_national_id)
        self.target_mobile = normalize_digits(self.target_mobile)
        if self.scope == "SCHOOL" and not self.school_id:
            raise ValueError("school_id is required for SCHOOL discounts")
        if self.scope == "INDIVIDUAL" and not self.target_national_id and not self.target_mobile:
            raise ValueError("target_national_id or target_mobile is required for INDIVIDUAL discounts")
        if self.scope != "SCHOOL":
            self.school_id = None
        if self.scope != "INDIVIDUAL":
            self.target_national_id = None
            self.target_mobile = None
        return self


class DiscountUpdateInput(BaseModel):
    title: Optional[str] = Field(default=None, max_length=200)
    scope: Literal["SCHOOL", "INDIVIDUAL", "GLOBAL"] = "SCHOOL"
    school_id: Optional[UUID] = None
    target_national_id: Optional[str] = Field(default=None, max_length=16)
    target_mobile: Optional[str] = Field(default=None, max_length=16)
    max_uses: Optional[int] = Field(default=None, ge=1)
    percent: int = Field(ge=1, le=100)
    expires_at: datetime
    active: bool = True

    @field_validator("expires_at")
    @classmethod
    def future_expiry(cls, value):
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("Expiry must include a timezone")
        return value.astimezone(timezone.utc)

    @model_validator(mode="after")
    def validate_scope_targets(self):
        self.title = self.title.strip() or None if self.title else None
        self.target_national_id = normalize_digits(self.target_national_id)
        self.target_mobile = normalize_digits(self.target_mobile)
        if self.scope == "SCHOOL" and not self.school_id:
            raise ValueError("school_id is required for SCHOOL discounts")
        if self.scope == "INDIVIDUAL" and not self.target_national_id and not self.target_mobile:
            raise ValueError("target_national_id or target_mobile is required for INDIVIDUAL discounts")
        if self.scope != "SCHOOL":
            self.school_id = None
        if self.scope != "INDIVIDUAL":
            self.target_national_id = None
            self.target_mobile = None
        return self


class DiscountToggleInput(BaseModel):
    active: Optional[bool] = None


class PaymentInput(BaseModel):
    student_id: UUID
    discount_code: Optional[str] = Field(default=None, min_length=1, max_length=64)


class MockResult(BaseModel):
    success: bool


def discount_view(item: DiscountModel) -> dict:
    return {
        "id": item.id,
        "code": item.code,
        "title": item.title,
        "scope": item.scope,
        "school_id": item.school_id,
        "target_national_id": item.target_national_id,
        "target_mobile": item.target_mobile,
        "max_uses": item.max_uses,
        "used_count": item.used_count,
        "percent": item.percent,
        "expires_at": item.expires_at,
        "active": item.active,
    }


def payment_view(payment):
    return {"id": payment.id, "student_id": payment.student_id, "school_id": payment.school_id,
            "school_name": payment.school_name or "مستقل / آزاد",
            "price": payment.price, "amount": payment.amount, "currency": "IRR",
            "discount_percent": payment.discount_percent, "status": payment.status,
            "session_id": payment.session_id, "created_at": payment.created_at, "paid_at": payment.paid_at}


def utc(value):
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


async def valid_discount(db, discount, student_id, school_id, child=None):
    if not discount or not discount.active or utc(discount.expires_at) <= datetime.now(timezone.utc):
        raise HTTPException(status_code=422, detail="Discount is invalid or expired")
    if discount.max_uses is not None and discount.used_count >= discount.max_uses:
        raise HTTPException(status_code=422, detail="Discount usage limit reached")
    scope = (discount.scope or "SCHOOL").upper()
    if scope == "SCHOOL":
        if not school_id or discount.school_id != str(school_id):
            raise HTTPException(status_code=422, detail="Discount is invalid, expired, or belongs to another school")
    elif scope == "INDIVIDUAL":
        if child is not None:
            child_nid = normalize_digits(child.get("nationalId"))
            child_mobile = normalize_digits(child.get("parentMobile"))
            nid_ok = not discount.target_national_id or (child_nid == discount.target_national_id)
            mob_ok = not discount.target_mobile or (child_mobile == discount.target_mobile)
            if not (nid_ok and mob_ok):
                raise HTTPException(status_code=422, detail="Discount does not belong to this individual")
    elif scope != "GLOBAL":
        raise HTTPException(status_code=422, detail="Unsupported discount scope")

    used = await db.scalar(select(DiscountRedemptionModel.id).where(
        DiscountRedemptionModel.discount_id == discount.id, DiscountRedemptionModel.student_id == student_id))
    if used:
        raise HTTPException(status_code=409, detail="Student has already used this discount")


async def mark_paid(db, payment, school_id, child=None):
    normalized_school = str(school_id) if school_id else None
    if payment.school_id != normalized_school:
        raise HTTPException(status_code=409, detail="Student school changed; create a new payment")
    if payment.discount_id:
        discount = await db.scalar(select(DiscountModel).where(DiscountModel.id == payment.discount_id).with_for_update())
        await valid_discount(db, discount, payment.student_id, normalized_school, child=child)
        discount.used_count += 1
        db.add(DiscountRedemptionModel(discount_id=discount.id, student_id=payment.student_id, payment_id=payment.id))
    payment.status = "PAID"
    payment.paid_at = datetime.now(timezone.utc)
    try:
        await db.flush()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Discount already used")


async def discount_available_for_confirmation(db, payment) -> bool:
    if not payment.discount_id:
        return True
    discount = await db.scalar(select(DiscountModel).where(DiscountModel.id == payment.discount_id).with_for_update())
    if not discount or discount.school_id != payment.school_id:
        return False
    redeemed = await db.scalar(select(DiscountRedemptionModel.id).where(
        DiscountRedemptionModel.discount_id == payment.discount_id,
        DiscountRedemptionModel.student_id == payment.student_id))
    return redeemed is None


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
    if request.scope == "SCHOOL":
        schools = await auth_get("/api/v1/auth/admin/organization-applications/all", credentials)
        if not isinstance(schools, list) or not any(item.get("id") == str(request.school_id) and item.get("kind") == "SCHOOL" and item.get("status") == "APPROVED" for item in schools if isinstance(item, dict)):
            raise HTTPException(status_code=422, detail="School must exist and be approved")
    discount = DiscountModel(
        code=request.code.upper(),
        title=request.title,
        scope=request.scope,
        school_id=str(request.school_id) if request.school_id else None,
        target_national_id=request.target_national_id,
        target_mobile=request.target_mobile,
        max_uses=request.max_uses,
        used_count=0,
        percent=request.percent,
        expires_at=request.expires_at,
        active=request.active,
        created_by=user.user_id,
    )
    db.add(discount)
    try:
        await db.flush()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Discount code already exists")
    await db.commit()
    return discount_view(discount)


@router.get("/admin/discounts")
async def list_discounts(user: AuthenticatedUser = Depends(require_role("ADMIN")), db: AsyncSession = Depends(get_db_session)):
    discounts = (await db.scalars(select(DiscountModel).order_by(DiscountModel.created_at.desc()))).all()
    return [discount_view(item) for item in discounts]


@router.put("/admin/discounts/{discount_id}")
async def update_discount(
    discount_id: str,
    request: DiscountUpdateInput,
    user: AuthenticatedUser = Depends(require_role("ADMIN")),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: AsyncSession = Depends(get_db_session),
):
    del user
    discount = await db.get(DiscountModel, discount_id)
    if not discount:
        raise HTTPException(status_code=404, detail="Discount not found")
    if request.scope == "SCHOOL":
        schools = await auth_get("/api/v1/auth/admin/organization-applications/all", credentials)
        if not isinstance(schools, list) or not any(item.get("id") == str(request.school_id) and item.get("kind") == "SCHOOL" and item.get("status") == "APPROVED" for item in schools if isinstance(item, dict)):
            raise HTTPException(status_code=422, detail="School must exist and be approved")
    discount.title = request.title
    discount.scope = request.scope
    discount.school_id = str(request.school_id) if request.school_id else None
    discount.target_national_id = request.target_national_id
    discount.target_mobile = request.target_mobile
    discount.max_uses = request.max_uses
    discount.percent = request.percent
    discount.expires_at = request.expires_at
    discount.active = request.active
    await db.commit()
    return discount_view(discount)


@router.patch("/admin/discounts/{discount_id}/toggle")
async def toggle_discount(
    discount_id: str,
    request: Optional[DiscountToggleInput] = None,
    user: AuthenticatedUser = Depends(require_role("ADMIN")),
    db: AsyncSession = Depends(get_db_session),
):
    del user
    discount = await db.get(DiscountModel, discount_id)
    if not discount:
        raise HTTPException(status_code=404, detail="Discount not found")
    discount.active = request.active if (request and request.active is not None) else (not discount.active)
    await db.commit()
    return discount_view(discount)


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
    school_id = str(child["schoolId"]) if child.get("schoolId") else None
    school_name = child.get("schoolName") or "مستقل / آزاد"
    discount = None
    if request.discount_code:
        discount = await db.scalar(select(DiscountModel).where(DiscountModel.code == request.discount_code.upper()))
        await valid_discount(db, discount, student_id, school_id, child=child)
    percent = discount.percent if discount else 0
    payment = AssessmentPaymentModel(student_id=student_id, parent_id=user.user_id, school_id=school_id,
        school_name=school_name, price=price.amount, amount=(price.amount * (100 - percent) + 99) // 100,
        discount_id=discount.id if discount else None, discount_percent=percent, status="PENDING")
    db.add(payment)
    await db.flush()
    db.add(PaymentEventModel(payment_id=payment.id, event_type="ORDER_CREATED"))
    if payment.amount == 0:
        await mark_paid(db, payment, school_id, child=child)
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


def ikc_return(payment_id: str, status: str) -> RedirectResponse:
    return RedirectResponse(settings.IKC_RETURN_URL + ("&" if "?" in settings.IKC_RETURN_URL else "?") +
                            urlencode({"payment": payment_id, "status": status}), status_code=303)


@router.post("/{payment_id}/irankish/start")
async def start_irankish(payment_id: UUID, user: AuthenticatedUser = Depends(require_role("PARENT")),
                         credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme), db: AsyncSession = Depends(get_db_session)):
    if not ikc.configured():
        raise HTTPException(status_code=503, detail="Iran Kish gateway is not configured")
    payment = await db.scalar(select(AssessmentPaymentModel).where(AssessmentPaymentModel.id == str(payment_id)).with_for_update())
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    await child_context(payment.student_id, credentials)
    if payment.status != "PENDING" or payment.amount == 0:
        raise HTTPException(status_code=409, detail="Payment is not pending")
    if payment.amount < 1000:
        raise HTTPException(status_code=422, detail="Iran Kish minimum purchase amount is 1000 IRR")
    existing = await db.scalar(select(PaymentAttemptModel).where(
        PaymentAttemptModel.payment_id == payment.id, PaymentAttemptModel.provider == "irankish",
        PaymentAttemptModel.status.in_(["REQUESTING", "TOKENIZED", "UNKNOWN"])).order_by(PaymentAttemptModel.created_at.desc()))
    if existing:
        if existing.status == "TOKENIZED" and existing.token_expires_at and utc(existing.token_expires_at) > datetime.now(timezone.utc):
            return {"attempt_id": existing.id, "url": ikc.PAYMENT_URL, "method": "POST",
                    "field": "tokenIdentity", "token": existing.provider_transaction_id}
        if existing.status in ("REQUESTING", "UNKNOWN"):
            raise HTTPException(status_code=409, detail="Previous payment attempt requires reconciliation")
        raise HTTPException(status_code=409, detail="Expired token requires reconciliation before retry")
    attempt = PaymentAttemptModel(payment_id=payment.id, provider="irankish", amount=payment.amount,
                                  currency="IRR", request_id=uuid4().hex[:20], status="REQUESTING")
    db.add(attempt)
    await db.flush()
    db.add(PaymentEventModel(payment_id=payment.id, attempt_id=attempt.id, event_type="TOKEN_REQUESTED"))
    await db.commit()
    try:
        token = await ikc.make_token(payment.amount, attempt.request_id)
    except ikc.IranKishError as exc:
        attempt.status = "UNKNOWN" if exc.code == "PROVIDER_UNAVAILABLE" else "FAILED"
        db.add(PaymentEventModel(payment_id=payment.id, attempt_id=attempt.id, event_type="TOKEN_REQUEST_FAILED", provider_code=exc.code))
        await db.commit()
        raise HTTPException(status_code=502, detail="Payment gateway did not issue a token") from exc
    attempt.provider_transaction_id = token.value
    attempt.token_expires_at = token.expires_at
    attempt.status = "TOKENIZED"
    db.add(PaymentEventModel(payment_id=payment.id, attempt_id=attempt.id, event_type="TOKEN_ISSUED"))
    await db.commit()
    return {"attempt_id": attempt.id, "url": ikc.PAYMENT_URL, "method": "POST",
            "field": "tokenIdentity", "token": token.value}


@router.post("/callback/irankish")
async def irankish_callback(request: Request, db: AsyncSession = Depends(get_db_session)):
    if not ikc.configured():
        raise HTTPException(status_code=503, detail="Iran Kish gateway is not configured")
    form = await request.form()
    token = str(form.get("token") or "")
    attempt = await db.scalar(select(PaymentAttemptModel).where(
        PaymentAttemptModel.provider == "irankish", PaymentAttemptModel.provider_transaction_id == token)) if token else None
    if not attempt:
        raise HTTPException(status_code=404, detail="Payment attempt not found")
    payment = await db.scalar(select(AssessmentPaymentModel).where(AssessmentPaymentModel.id == attempt.payment_id).with_for_update())
    attempt = await db.scalar(select(PaymentAttemptModel).where(PaymentAttemptModel.id == attempt.id).with_for_update())
    if payment.status in ("PAID", "STARTED") and attempt.status == "VERIFIED":
        return ikc_return(payment.id, "paid")
    if payment.status != "PENDING" or attempt.status not in ("TOKENIZED", "UNKNOWN"):
        return ikc_return(payment.id, "pending")
    if (str(form.get("RequestId")) != attempt.request_id or
        str(form.get("acceptorId")) != settings.IKC_ACCEPTOR_ID or
        not str(form.get("amount") or "").isdigit() or int(str(form.get("amount"))) != payment.amount):
        db.add(PaymentEventModel(payment_id=payment.id, attempt_id=attempt.id, event_type="CALLBACK_MISMATCH"))
        await db.commit()
        return ikc_return(payment.id, "pending")
    code = str(form.get("responseCode") or "")
    if code != "00":
        attempt.status = "UNKNOWN"
        db.add(PaymentEventModel(payment_id=payment.id, attempt_id=attempt.id, event_type="CALLBACK_REPORTED_FAILURE", provider_code=code[:64]))
        await db.commit()
        return ikc_return(payment.id, "pending")
    reference = str(form.get("retrievalReferenceNumber") or "")
    trace = str(form.get("systemTraceAuditNumber") or "")
    if (not reference.isdigit() or len(reference) != 12 or
        not trace.isdigit() or len(trace) != 6):
        db.add(PaymentEventModel(payment_id=payment.id, attempt_id=attempt.id, event_type="CALLBACK_MISMATCH"))
        await db.commit()
        return ikc_return(payment.id, "pending")
    if not await discount_available_for_confirmation(db, payment):
        attempt.status = "FAILED"
        attempt.finalized_at = datetime.now(timezone.utc)
        payment.status = "FAILED"
        db.add(PaymentEventModel(payment_id=payment.id, attempt_id=attempt.id, event_type="DISCOUNT_ALREADY_USED"))
        await db.commit()
        return ikc_return(payment.id, "failed")
    try:
        await ikc.confirm(token, reference, trace, payment.amount)
    except ikc.IranKishError as exc:
        attempt.status = "UNKNOWN"
        db.add(PaymentEventModel(payment_id=payment.id, attempt_id=attempt.id, event_type="CONFIRMATION_UNCERTAIN", provider_code=exc.code))
        await db.commit()
        return ikc_return(payment.id, "pending")
    attempt.provider_reference_id = reference
    attempt.provider_trace_id = trace
    await mark_paid(db, payment, payment.school_id)
    attempt.status = "VERIFIED"
    attempt.finalized_at = datetime.now(timezone.utc)
    db.add(PaymentEventModel(payment_id=payment.id, attempt_id=attempt.id, event_type="PAYMENT_VERIFIED", provider_code="00"))
    await db.commit()
    return ikc_return(payment.id, "paid")


@router.post("/{payment_id}/irankish/reconcile")
async def reconcile_irankish(payment_id: UUID, user: AuthenticatedUser = Depends(require_role("PARENT")),
                             credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme), db: AsyncSession = Depends(get_db_session)):
    if not ikc.configured():
        raise HTTPException(status_code=503, detail="Iran Kish gateway is not configured")
    payment = await db.scalar(select(AssessmentPaymentModel).where(AssessmentPaymentModel.id == str(payment_id)).with_for_update())
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    await child_context(payment.student_id, credentials)
    if payment.status != "PENDING":
        return payment_view(payment)
    attempt = await db.scalar(select(PaymentAttemptModel).where(
        PaymentAttemptModel.payment_id == payment.id, PaymentAttemptModel.provider == "irankish",
        PaymentAttemptModel.status.in_(["REQUESTING", "TOKENIZED", "UNKNOWN"])).order_by(PaymentAttemptModel.created_at.desc()).with_for_update())
    if not attempt:
        raise HTTPException(status_code=409, detail="No active Iran Kish attempt")
    try:
        response = await ikc.inquire(attempt.provider_transaction_id, attempt.request_id)
    except ikc.IranKishError as exc:
        db.add(PaymentEventModel(payment_id=payment.id, attempt_id=attempt.id, event_type="INQUIRY_UNAVAILABLE", provider_code=exc.code))
        await db.commit()
        raise HTTPException(status_code=502, detail="Payment inquiry unavailable") from exc
    detail = response.get("result") or {}
    if isinstance(detail, list):
        detail = next((item for item in detail if isinstance(item, dict) and item.get("requestId") == attempt.request_id), {})
    if not isinstance(detail, dict) or response.get("status") is not True or str(response.get("responseCode")) != "00":
        return payment_view(payment)
    if (str(detail.get("requestId")) != attempt.request_id or
        str(detail.get("terminalId")) != settings.IKC_TERMINAL_ID or
        str(detail.get("acceptorId")) != settings.IKC_ACCEPTOR_ID or
        not str(detail.get("amount", "")).isdigit() or int(detail["amount"]) != payment.amount):
        db.add(PaymentEventModel(payment_id=payment.id, attempt_id=attempt.id, event_type="INQUIRY_MISMATCH"))
        await db.commit()
        return payment_view(payment)
    if detail.get("isReversed") is True:
        attempt.status = "REVERSED"
        attempt.finalized_at = datetime.now(timezone.utc)
        db.add(PaymentEventModel(payment_id=payment.id, attempt_id=attempt.id, event_type="PAYMENT_REVERSED"))
        await db.commit()
        return payment_view(payment)
    if str(detail.get("responseCode")) != "00":
        attempt.status = "FAILED"
        attempt.finalized_at = datetime.now(timezone.utc)
        payment.status = "FAILED"
        db.add(PaymentEventModel(payment_id=payment.id, attempt_id=attempt.id, event_type="PAYMENT_FAILED", provider_code=str(detail.get("responseCode"))[:64]))
        await db.commit()
        return payment_view(payment)
    token = str(detail.get("tokenIdentity") or "")
    reference = str(detail.get("retrievalReferenceNumber") or "")
    trace = str(detail.get("systemTraceAuditNumber") or "")
    if token != attempt.provider_transaction_id or not reference.isdigit() or not trace.isdigit():
        return payment_view(payment)
    if not await discount_available_for_confirmation(db, payment):
        if detail.get("isVerified") is True:
            attempt.status = "UNKNOWN"
            event_type = "MANUAL_REVIEW_REQUIRED"
        else:
            attempt.status = "FAILED"
            attempt.finalized_at = datetime.now(timezone.utc)
            payment.status = "FAILED"
            event_type = "DISCOUNT_ALREADY_USED"
        db.add(PaymentEventModel(payment_id=payment.id, attempt_id=attempt.id, event_type=event_type))
        await db.commit()
        return payment_view(payment)
    if detail.get("isVerified") is not True:
        try:
            await ikc.confirm(token, reference, trace, payment.amount)
        except ikc.IranKishError:
            attempt.status = "UNKNOWN"
            await db.commit()
            return payment_view(payment)
    attempt.provider_reference_id = reference
    attempt.provider_trace_id = trace
    await mark_paid(db, payment, payment.school_id)
    attempt.status = "VERIFIED"
    attempt.finalized_at = datetime.now(timezone.utc)
    db.add(PaymentEventModel(payment_id=payment.id, attempt_id=attempt.id, event_type="PAYMENT_VERIFIED", provider_code="00"))
    await db.commit()
    return payment_view(payment)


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
        await mark_paid(db, payment, child.get("schoolId"), child=child)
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
