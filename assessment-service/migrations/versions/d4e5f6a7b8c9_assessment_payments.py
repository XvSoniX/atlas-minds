"""Assessment prices, school discounts and per-attempt payments."""
from alembic import op
import sqlalchemy as sa

revision = "d4e5f6a7b8c9"
down_revision = "c3d4e5f6a7b8"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("assessment_price",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("amount", sa.BigInteger(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_by", sa.String(64), nullable=False),
        sa.CheckConstraint("id = 1", name="ck_assessment_price_singleton"),
        sa.CheckConstraint("amount > 0", name="ck_assessment_price_positive"))
    op.create_table("assessment_discounts",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("code", sa.String(64), nullable=False, unique=True),
        sa.Column("school_id", sa.String(36), nullable=False, index=True),
        sa.Column("percent", sa.Integer(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("active", sa.Boolean(), nullable=False),
        sa.Column("created_by", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("percent >= 1 AND percent <= 100", name="ck_assessment_discount_percent"))
    op.create_table("assessment_payments",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("student_id", sa.String(36), nullable=False, index=True),
        sa.Column("parent_id", sa.String(64), nullable=False),
        sa.Column("school_id", sa.String(36), nullable=False),
        sa.Column("school_name", sa.String(255), nullable=False),
        sa.Column("price", sa.BigInteger(), nullable=False),
        sa.Column("amount", sa.BigInteger(), nullable=False),
        sa.Column("discount_id", sa.String(36), sa.ForeignKey("assessment_discounts.id")),
        sa.Column("discount_percent", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(24), nullable=False),
        sa.Column("session_id", sa.String(36), sa.ForeignKey("assessment_sessions.id"), unique=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("paid_at", sa.DateTime(timezone=True)),
        sa.CheckConstraint("price > 0 AND amount >= 0 AND amount <= price", name="ck_assessment_payment_amount"))
    op.create_table("assessment_discount_redemptions",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("discount_id", sa.String(36), sa.ForeignKey("assessment_discounts.id"), nullable=False),
        sa.Column("student_id", sa.String(36), nullable=False),
        sa.Column("payment_id", sa.String(36), sa.ForeignKey("assessment_payments.id"), nullable=False, unique=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("discount_id", "student_id", name="uq_discount_student_redemption"))


def downgrade():
    op.drop_table("assessment_discount_redemptions")
    op.drop_table("assessment_payments")
    op.drop_table("assessment_discounts")
    op.drop_table("assessment_price")
