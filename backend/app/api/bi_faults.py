from datetime import date, datetime, time, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.bi_fault import BiFault, BiSyncRun
from app.schemas import CamelModel
from app.services.bi_fault_edits import Merged, category_labels, load_edits, merge

router = APIRouter(prefix="/public/bi-faults", tags=["bi-faults"])

STALE_AFTER = timedelta(minutes=60)
MAX_RANGE_DAYS = 366
MAX_ROWS = 5000
PLAIN_FIELDS = (
    "fault_code",
    "is_failure_code",
    "failure_name",
    "fault_date",
    "dt_status",
    "sys_code",
    "dm_area",
    "rpt_user",
    "device_code",
    "device_name",
    "fault_describe",
    "exe_user",
    "ques_name",
    "reason_name",
    "solution_name",
    "pending_memo",
    "workshop",
    "accept_time",
    "fault_time",
    "last_seen_at",
    "data_changed_at",
)


class BiFaultOut(CamelModel):
    fault_code: str
    is_failure_code: str | None
    failure_name: str | None
    fault_date: datetime | None
    dt_status: str | None
    sys_code: str | None
    dm_area: str | None
    rpt_user: str | None
    device_code: str | None
    device_name: str | None
    fault_describe: str | None
    exe_user: str | None
    ques_name: str | None
    reason_name: str | None
    solution_name: str | None
    pending_memo: str | None
    workshop: str | None
    accept_time: float | None
    fault_time: float | None
    last_seen_at: datetime
    data_changed_at: datetime
    source_missing: bool
    category_codes: list[str] | None = None
    category_labels: list[str] | None = None
    edited: list[str] = []
    bi: dict[str, str | None] = {}
    bi_changed: list[str] = []
    edited_by: str | None = None
    edited_at: datetime | None = None


class BiSyncStatusOut(CamelModel):
    last_status: str | None
    last_attempt_at: datetime | None
    last_error: str | None
    last_success_at: datetime | None
    stale: bool


class BiFaultListOut(CamelModel):
    items: list[BiFaultOut]
    total: int
    sync: BiSyncStatusOut


def as_utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def read_sync_status(db: Session) -> BiSyncStatusOut:
    last = db.scalar(select(BiSyncRun).order_by(BiSyncRun.id.desc()).limit(1))
    ok = db.scalar(select(BiSyncRun).where(BiSyncRun.status == "success").order_by(BiSyncRun.id.desc()).limit(1))
    ok_at = as_utc(ok.finished_at or ok.started_at) if ok else None
    stale = ok_at is None or datetime.now(timezone.utc) - ok_at > STALE_AFTER
    return BiSyncStatusOut(
        last_status=last.status if last else None,
        last_attempt_at=as_utc(last.finished_at or last.started_at) if last else None,
        last_error=last.error if last and last.status != "success" else None,
        last_success_at=ok_at,
        stale=stale,
    )


def to_out(row: BiFault, merged: Merged | None = None, labels: list[str] | None = None) -> BiFaultOut:
    merged = merged or merge(row, None)
    values = {field: getattr(row, field) for field in PLAIN_FIELDS}
    values.update(merged.values)
    return BiFaultOut(
        **values,
        source_missing=row.source_missing_at is not None,
        category_codes=merged.category_codes,
        category_labels=labels if merged.category_codes else None,
        edited=merged.edited,
        bi=merged.originals,
        bi_changed=merged.changed,
        edited_by=merged.edited_by,
        edited_at=merged.edited_at,
    )


def to_out_list(db: Session, rows: list[BiFault]) -> list[BiFaultOut]:
    edits = load_edits(db, [row.fault_code for row in rows])
    labels = category_labels(db, list(edits.values()))
    return [to_out(row, merge(row, edits.get(row.fault_code)), labels.get(row.fault_code)) for row in rows]


@router.get("/status", response_model=BiSyncStatusOut)
def get_status(db: Session = Depends(get_db)) -> BiSyncStatusOut:
    return read_sync_status(db)


@router.get("", response_model=BiFaultListOut)
def list_bi_faults(
    date_from: date = Query(alias="from"),
    date_to: date = Query(alias="to"),
    workshop: str | None = None,
    dm_area: str | None = None,
    include_missing: bool = False,
    db: Session = Depends(get_db),
) -> BiFaultListOut:
    if date_to < date_from:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Tanggal akhir harus sama atau setelah tanggal awal.")
    if (date_to - date_from).days > MAX_RANGE_DAYS:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Rentang maksimal {MAX_RANGE_DAYS} hari.")
    query = select(BiFault).where(
        BiFault.fault_date >= datetime.combine(date_from, time.min),
        BiFault.fault_date < datetime.combine(date_to + timedelta(days=1), time.min),
    )
    if workshop:
        query = query.where(BiFault.workshop == workshop)
    if not include_missing:
        query = query.where(BiFault.source_missing_at.is_(None))
    rows = db.scalars(query.order_by(BiFault.fault_date.desc(), BiFault.fault_code).limit(MAX_ROWS)).all()
    items = to_out_list(db, list(rows))
    if dm_area:
        items = [item for item in items if item.dm_area == dm_area]
    return BiFaultListOut(items=items, total=len(items), sync=read_sync_status(db))
