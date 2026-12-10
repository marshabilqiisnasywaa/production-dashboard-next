"""Create bi_faults and bi_sync_runs tables for the BI fault sync."""

import sqlalchemy as sa
from alembic import op

revision = "0059"
down_revision = "0058"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "bi_faults",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("fault_code", sa.String(length=64), nullable=False),
        sa.Column("is_failure_code", sa.String(length=16), nullable=True),
        sa.Column("failure_name", sa.Text(), nullable=True),
        sa.Column("fault_date", sa.DateTime(), nullable=True),
        sa.Column("dt_status", sa.String(length=64), nullable=True),
        sa.Column("sys_code", sa.String(length=64), nullable=True),
        sa.Column("dm_area", sa.String(length=32), nullable=True),
        sa.Column("rpt_user", sa.String(length=255), nullable=True),
        sa.Column("device_code", sa.String(length=64), nullable=True),
        sa.Column("device_name", sa.String(length=255), nullable=True),
        sa.Column("fault_describe", sa.Text(), nullable=True),
        sa.Column("exe_user", sa.String(length=255), nullable=True),
        sa.Column("ques_name", sa.Text(), nullable=True),
        sa.Column("reason_name", sa.Text(), nullable=True),
        sa.Column("solution_name", sa.Text(), nullable=True),
        sa.Column("pending_memo", sa.Text(), nullable=True),
        sa.Column("workshop", sa.String(length=64), nullable=True),
        sa.Column("accept_time", sa.Float(), nullable=True),
        sa.Column("fault_time", sa.Float(), nullable=True),
        sa.Column("raw", sa.JSON(), nullable=True),
        sa.Column("first_seen_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("data_changed_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("source_missing_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_bi_faults_fault_code", "bi_faults", ["fault_code"], unique=True)
    op.create_index("ix_bi_faults_fault_date", "bi_faults", ["fault_date"])
    op.create_index("ix_bi_faults_dt_status", "bi_faults", ["dt_status"])
    op.create_index("ix_bi_faults_dm_area", "bi_faults", ["dm_area"])
    op.create_index("ix_bi_faults_workshop", "bi_faults", ["workshop"])
    op.create_index("ix_bi_faults_source_missing_at", "bi_faults", ["source_missing_at"])

    op.create_table(
        "bi_sync_runs",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("window_start", sa.Date(), nullable=True),
        sa.Column("window_end", sa.Date(), nullable=True),
        sa.Column("fetched_count", sa.Integer(), server_default="0", nullable=False),
        sa.Column("inserted_count", sa.Integer(), server_default="0", nullable=False),
        sa.Column("updated_count", sa.Integer(), server_default="0", nullable=False),
        sa.Column("restored_count", sa.Integer(), server_default="0", nullable=False),
        sa.Column("missing_count", sa.Integer(), server_default="0", nullable=False),
        sa.Column("error", sa.Text(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_bi_sync_runs_status", "bi_sync_runs", ["status"])


def downgrade() -> None:
    op.drop_index("ix_bi_sync_runs_status", table_name="bi_sync_runs")
    op.drop_table("bi_sync_runs")
    op.drop_index("ix_bi_faults_source_missing_at", table_name="bi_faults")
    op.drop_index("ix_bi_faults_workshop", table_name="bi_faults")
    op.drop_index("ix_bi_faults_dm_area", table_name="bi_faults")
    op.drop_index("ix_bi_faults_dt_status", table_name="bi_faults")
    op.drop_index("ix_bi_faults_fault_date", table_name="bi_faults")
    op.drop_index("ix_bi_faults_fault_code", table_name="bi_faults")
    op.drop_table("bi_faults")