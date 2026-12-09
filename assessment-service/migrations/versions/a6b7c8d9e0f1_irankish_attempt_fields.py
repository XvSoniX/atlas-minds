"""Track Iran Kish request identity and token expiry."""
from alembic import op
import sqlalchemy as sa

revision = "a6b7c8d9e0f1"
down_revision = "f1a2b3c4d5e6"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("assessment_payment_attempts", sa.Column("request_id", sa.String(20)))
    op.add_column("assessment_payment_attempts", sa.Column("token_expires_at", sa.DateTime(timezone=True)))
    op.add_column("assessment_payment_attempts", sa.Column("provider_trace_id", sa.String(6)))
    op.create_unique_constraint("uq_payment_attempt_request_id", "assessment_payment_attempts", ["request_id"])


def downgrade():
    op.drop_constraint("uq_payment_attempt_request_id", "assessment_payment_attempts", type_="unique")
    op.drop_column("assessment_payment_attempts", "provider_trace_id")
    op.drop_column("assessment_payment_attempts", "token_expires_at")
    op.drop_column("assessment_payment_attempts", "request_id")
