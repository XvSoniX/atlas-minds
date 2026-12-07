import uuid
from datetime import datetime, timezone

from sqlalchemy import BigInteger, Boolean, CheckConstraint, DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.infrastructure.persistence.base import Base


def now_utc():
    return datetime.now(timezone.utc)


class AssessmentPriceModel(Base):
    __tablename__ = "assessment_price"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    amount: Mapped[int] = mapped_column(BigInteger, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)
    updated_by: Mapped[str] = mapped_column(String(64), nullable=False)
    __table_args__ = (CheckConstraint("id = 1", name="ck_assessment_price_singleton"), CheckConstraint("amount > 0", name="ck_assessment_price_positive"))


class DiscountModel(Base):
    __tablename__ = "assessment_discounts"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    code: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    title: Mapped[str | None] = mapped_column(String(200), nullable=True)
    scope: Mapped[str] = mapped_column(String(24), nullable=False, default="SCHOOL")
    school_id: Mapped[str | None] = mapped_column(String(36), nullable=True, index=True)
    target_national_id: Mapped[str | None] = mapped_column(String(16), nullable=True)
    target_mobile: Mapped[str | None] = mapped_column(String(16), nullable=True)
    max_uses: Mapped[int | None] = mapped_column(Integer, nullable=True)
    used_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    percent: Mapped[int] = mapped_column(Integer, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_by: Mapped[str] = mapped_column(String(64), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)
    __table_args__ = (CheckConstraint("percent >= 1 AND percent <= 100", name="ck_assessment_discount_percent"),)


class AssessmentPaymentModel(Base):
    __tablename__ = "assessment_payments"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    student_id: Mapped[str] = mapped_column(String(36), nullable=False, index=True)
    parent_id: Mapped[str] = mapped_column(String(64), nullable=False)
    school_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    school_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    price: Mapped[int] = mapped_column(BigInteger, nullable=False)
    amount: Mapped[int] = mapped_column(BigInteger, nullable=False)
    discount_id: Mapped[str | None] = mapped_column(ForeignKey("assessment_discounts.id"))
    discount_percent: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    status: Mapped[str] = mapped_column(String(24), nullable=False)
    session_id: Mapped[str | None] = mapped_column(ForeignKey("assessment_sessions.id"), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    __table_args__ = (CheckConstraint("price > 0 AND amount >= 0 AND amount <= price", name="ck_assessment_payment_amount"),)


class DiscountRedemptionModel(Base):
    __tablename__ = "assessment_discount_redemptions"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    discount_id: Mapped[str] = mapped_column(ForeignKey("assessment_discounts.id"), nullable=False)
    student_id: Mapped[str] = mapped_column(String(36), nullable=False)
    payment_id: Mapped[str] = mapped_column(ForeignKey("assessment_payments.id"), nullable=False, unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)
    __table_args__ = (UniqueConstraint("discount_id", "student_id", name="uq_discount_student_redemption"),)


class PaymentAttemptModel(Base):
    __tablename__ = "assessment_payment_attempts"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    payment_id: Mapped[str] = mapped_column(ForeignKey("assessment_payments.id"), nullable=False, index=True)
    provider: Mapped[str] = mapped_column(String(40), nullable=False)
    request_id: Mapped[str | None] = mapped_column(String(20))
    token_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    provider_transaction_id: Mapped[str | None] = mapped_column(String(128))
    provider_reference_id: Mapped[str | None] = mapped_column(String(128))
    provider_trace_id: Mapped[str | None] = mapped_column(String(6))
    amount: Mapped[int] = mapped_column(BigInteger, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="IRR")
    status: Mapped[str] = mapped_column(String(24), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)
    finalized_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    __table_args__ = (
        UniqueConstraint("provider", "provider_transaction_id", name="uq_payment_attempt_provider_transaction"),
        UniqueConstraint("request_id", name="uq_payment_attempt_request_id"),
        CheckConstraint("amount > 0", name="ck_payment_attempt_amount_positive"),
    )


class PaymentEventModel(Base):
    __tablename__ = "assessment_payment_events"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    payment_id: Mapped[str] = mapped_column(ForeignKey("assessment_payments.id"), nullable=False, index=True)
    attempt_id: Mapped[str | None] = mapped_column(ForeignKey("assessment_payment_attempts.id"))
    event_type: Mapped[str] = mapped_column(String(40), nullable=False)
    provider_code: Mapped[str | None] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)
