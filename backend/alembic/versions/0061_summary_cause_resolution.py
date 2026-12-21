"""Add cause and resolution audit time to meeting summaries."""

import sqlalchemy as sa
from alembic import op

revision = "0061"
down_revision = "0060"
branch_labels = None
depends_on = None

TABLES = ("dm_meeting_summaries", "workshop_meeting_summaries")


def upgrade() -> None:
    inspector = sa.inspect(op.get_bind())
    for table in TABLES:
        existing = {column["name"] for column in inspector.get_columns(table)}
        if "cause" not in existing:
            op.add_column(table, sa.Column("cause", sa.Text(), nullable=True))
        if "resolved_recorded_at" not in existing:
            op.add_column(table, sa.Column("resolved_recorded_at", sa.DateTime(timezone=True), nullable=True))
        op.execute(
            f"UPDATE {table} SET resolved_recorded_at = resolved_at "
            "WHERE resolved_at IS NOT NULL AND resolved_recorded_at IS NULL"
        )


def downgrade() -> None:
    for table in TABLES:
        op.drop_column(table, "resolved_recorded_at")
        op.drop_column(table, "cause")
