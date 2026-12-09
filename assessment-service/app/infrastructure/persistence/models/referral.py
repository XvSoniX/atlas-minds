from datetime import datetime
from sqlalchemy import DateTime, ForeignKey, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column
from app.infrastructure.persistence.base import Base


class AssessmentReportReferralModel(Base):
    __tablename__ = "assessment_report_referrals"
    __table_args__ = (UniqueConstraint("session_id", "clinic_id", name="uq_report_referral_session_clinic"),)

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(String(36), ForeignKey("assessment_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    clinic_id: Mapped[str] = mapped_column(String(36), nullable=False, index=True)
    shared_by: Mapped[str] = mapped_column(String(64), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
