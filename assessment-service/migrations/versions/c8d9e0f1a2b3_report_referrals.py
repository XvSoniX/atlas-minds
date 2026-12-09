from alembic import op
import sqlalchemy as sa

revision = "c8d9e0f1a2b3"
down_revision = "b7c8d9e0f1a2"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "assessment_report_referrals",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("session_id", sa.String(36), sa.ForeignKey("assessment_sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("clinic_id", sa.String(36), nullable=False),
        sa.Column("shared_by", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("session_id", "clinic_id", name="uq_report_referral_session_clinic"),
    )
    op.create_index("ix_assessment_report_referrals_session_id", "assessment_report_referrals", ["session_id"])
    op.create_index("ix_assessment_report_referrals_clinic_id", "assessment_report_referrals", ["clinic_id"])


def downgrade():
    op.drop_table("assessment_report_referrals")
