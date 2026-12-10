"""Create bi_fault_edits for local edits on top of synced BI faults."""

import sqlalchemy as sa
from alembic import op

revision = "0060"
down_revision = "0059"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "bi_fault_edits",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("fault_code", sa.String(length=64), nullable=False),
        sa.Column("dm_area", sa.String(length=32), nullable=True),
        sa.Column("fault_describe", sa.Text(), nullable=True),
        sa.Column("ques_name", sa.Text(), nullable=True),
        sa.Column("solution_name", sa.Text(), nullable=True),
        sa.Column("pending_memo", sa.Text(), nullable=True),
        sa.Column("category_codes", sa.JSON(), nullable=True),
        sa.Column("edited_fields", sa.JSON(), nullable=False),
        sa.Column("baseline", sa.JSON(), nullable=False),
        sa.Column("edited_by", sa.String(length=120), nullable=True),
        sa.Column("edited_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_bi_fault_edits_fault_code", "bi_fault_edits", ["fault_code"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_bi_fault_edits_fault_code", table_name="bi_fault_edits")
    op.drop_table("bi_fault_edits")
