"""Require reviewer approval before a question enters an assessment.

Revision ID: ea03d429a518
Revises: c3d4e5f6a7b8
"""
from alembic import op
import sqlalchemy as sa

revision = "ea03d429a518"
down_revision = "d4e5f6a7b8c9"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("questions", sa.Column("review_status", sa.String(32), nullable=False, server_default="PENDING"))
    op.create_index("ix_questions_review_status", "questions", ["review_status"])
    # Existing published seed questions had no reviewer decision. Fail closed.
    op.execute("UPDATE questions SET is_active = false")


def downgrade() -> None:
    op.drop_index("ix_questions_review_status", table_name="questions")
    op.drop_column("questions", "review_status")
