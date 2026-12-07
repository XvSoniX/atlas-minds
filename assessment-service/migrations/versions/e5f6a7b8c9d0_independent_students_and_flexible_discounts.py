"""Support independent students (nullable school) and 3-scope flexible discounts.

Revision ID: e5f6a7b8c9d0
Revises: ea03d429a518
"""
from alembic import op
import sqlalchemy as sa

revision = "e5f6a7b8c9d0"
down_revision = "ea03d429a518"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column("assessment_payments", "school_id", existing_type=sa.String(36), nullable=True)
    op.alter_column("assessment_payments", "school_name", existing_type=sa.String(255), nullable=True)
    op.alter_column("assessment_discounts", "school_id", existing_type=sa.String(36), nullable=True)
    op.add_column("assessment_discounts", sa.Column("scope", sa.String(24), nullable=False, server_default="SCHOOL"))
    op.add_column("assessment_discounts", sa.Column("target_national_id", sa.String(16), nullable=True))
    op.add_column("assessment_discounts", sa.Column("target_mobile", sa.String(16), nullable=True))
    op.add_column("assessment_discounts", sa.Column("max_uses", sa.Integer(), nullable=True))
    op.add_column("assessment_discounts", sa.Column("used_count", sa.Integer(), nullable=False, server_default="0"))


def downgrade() -> None:
    op.drop_column("assessment_discounts", "used_count")
    op.drop_column("assessment_discounts", "max_uses")
    op.drop_column("assessment_discounts", "target_mobile")
    op.drop_column("assessment_discounts", "target_national_id")
    op.drop_column("assessment_discounts", "scope")
    op.alter_column("assessment_discounts", "school_id", existing_type=sa.String(36), nullable=False)
    op.alter_column("assessment_payments", "school_name", existing_type=sa.String(255), nullable=False)
    op.alter_column("assessment_payments", "school_id", existing_type=sa.String(36), nullable=False)
