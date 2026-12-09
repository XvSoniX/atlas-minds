"""Persist payment attempts and auditable state transitions."""
from alembic import op
import sqlalchemy as sa

revision = "f1a2b3c4d5e6"
down_revision = "ea03d429a518"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("assessment_payment_attempts",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("payment_id", sa.String(36), sa.ForeignKey("assessment_payments.id"), nullable=False),
        sa.Column("provider", sa.String(40), nullable=False),
        sa.Column("provider_transaction_id", sa.String(128)),
        sa.Column("provider_reference_id", sa.String(128)),
        sa.Column("amount", sa.BigInteger(), nullable=False),
        sa.Column("currency", sa.String(3), nullable=False),
        sa.Column("status", sa.String(24), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("finalized_at", sa.DateTime(timezone=True)),
        sa.UniqueConstraint("provider", "provider_transaction_id", name="uq_payment_attempt_provider_transaction"),
        sa.CheckConstraint("amount > 0", name="ck_payment_attempt_amount_positive"))
    op.create_index("ix_assessment_payment_attempts_payment_id", "assessment_payment_attempts", ["payment_id"])
    op.create_table("assessment_payment_events",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("payment_id", sa.String(36), sa.ForeignKey("assessment_payments.id"), nullable=False),
        sa.Column("attempt_id", sa.String(36), sa.ForeignKey("assessment_payment_attempts.id")),
        sa.Column("event_type", sa.String(40), nullable=False),
        sa.Column("provider_code", sa.String(64)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_assessment_payment_events_payment_id", "assessment_payment_events", ["payment_id"])


def downgrade():
    op.drop_index("ix_assessment_payment_events_payment_id", table_name="assessment_payment_events")
    op.drop_table("assessment_payment_events")
    op.drop_index("ix_assessment_payment_attempts_payment_id", table_name="assessment_payment_attempts")
    op.drop_table("assessment_payment_attempts")
