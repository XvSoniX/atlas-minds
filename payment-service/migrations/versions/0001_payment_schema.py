"""Payment-owned tables and transaction audit log."""
from alembic import op
from app.base import Base
import app.models  # noqa: F401

revision = "payment_0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    for table in Base.metadata.sorted_tables:
        table.create(op.get_bind())


def downgrade():
    for table in reversed(Base.metadata.sorted_tables):
        table.drop(op.get_bind())
