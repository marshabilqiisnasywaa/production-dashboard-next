from datetime import date, datetime

from sqlalchemy import JSON, Date, DateTime, Float, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class BiFault(Base):
    __tablename__ = "bi_faults"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    fault_code: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    is_failure_code: Mapped[str | None] = mapped_column(String(16), nullable=True)
    failure_name: Mapped[str | None] = mapped_column(Text, nullable=True)
    fault_date: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, index=True)
    dt_status: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    sys_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    dm_area: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    rpt_user: Mapped[str | None] = mapped_column(String(255), nullable=True)
    device_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    device_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    fault_describe: Mapped[str | None] = mapped_column(Text, nullable=True)
    exe_user: Mapped[str | None] = mapped_column(String(255), nullable=True)
    ques_name: Mapped[str | None] = mapped_column(Text, nullable=True)
    reason_name: Mapped[str | None] = mapped_column(Text, nullable=True)
    solution_name: Mapped[str | None] = mapped_column(Text, nullable=True)
    pending_memo: Mapped[str | None] = mapped_column(Text, nullable=True)
    workshop: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    accept_time: Mapped[float | None] = mapped_column(Float, nullable=True)
    fault_time: Mapped[float | None] = mapped_column(Float, nullable=True)
    raw: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    first_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    data_changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    source_missing_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True, index=True)


class BiSyncRun(Base):
    __tablename__ = "bi_sync_runs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    status: Mapped[str] = mapped_column(String(24), index=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    window_start: Mapped[date | None] = mapped_column(Date, nullable=True)
    window_end: Mapped[date | None] = mapped_column(Date, nullable=True)
    fetched_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    inserted_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    updated_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    restored_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    missing_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    error: Mapped[str | None] = mapped_column(Text, nullable=True)


class BiFaultEdit(Base):
    __tablename__ = "bi_fault_edits"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    fault_code: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    dm_area: Mapped[str | None] = mapped_column(String(32), nullable=True)
    fault_describe: Mapped[str | None] = mapped_column(Text, nullable=True)
    ques_name: Mapped[str | None] = mapped_column(Text, nullable=True)
    solution_name: Mapped[str | None] = mapped_column(Text, nullable=True)
    pending_memo: Mapped[str | None] = mapped_column(Text, nullable=True)
    category_codes: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    edited_fields: Mapped[list[str]] = mapped_column(JSON, default=list)
    baseline: Mapped[dict] = mapped_column(JSON, default=dict)
    edited_by: Mapped[str | None] = mapped_column(String(120), nullable=True)
    edited_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
