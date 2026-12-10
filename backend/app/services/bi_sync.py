from collections import Counter
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.bi_fault import BiFault, BiSyncRun

FIELD_MAP = {
    "fault_code": "fault_code",
    "is_failure_code": "is_failure_code",
    "failure_name": "failure_name",
    "fault_date": "fault_date",
    "TryO9LdLroC9LjTX": "dt_status",
    "sys_code": "sys_code",
    "GNTYTD7nSlk0AXF0": "dm_area",
    "rpt_user": "rpt_user",
    "device_code": "device_code",
    "device_name": "device_name",
    "fault_describe": "fault_describe",
    "exe_user": "exe_user",
    "ques_name": "ques_name",
    "reason_name": "reason_name",
    "solution_name": "solution_name",
    "pending_memo": "pending_memo",
    "workshop": "workshop",
    "sum(accept_time)": "accept_time",
    "sum(fault_time)": "fault_time",
}
NUMBER_COLUMNS = {"accept_time", "fault_time"}
LOAD_CHUNK = 500
MASS_MISSING_MIN = 10
MASS_MISSING_RATIO = 0.3


class BiSyncError(Exception):
    pass


@dataclass
class SyncResult:
    run_id: int
    fetched: int
    inserted: int
    updated: int
    restored: int
    marked_missing: int


def clean_text(value: Any) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def parse_fault_date(value: Any) -> datetime | None:
    if value in (None, ""):
        return None
    if isinstance(value, datetime):
        return value.replace(tzinfo=None)
    text = str(value).strip()
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%Y-%m-%d"):
        try:
            return datetime.strptime(text, fmt)
        except ValueError:
            continue
    raise BiSyncError(f"Format fault_date tidak dikenal: {text!r}")


def to_number(value: Any, source: str) -> float | None:
    if value in (None, ""):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        raise BiSyncError(f"Nilai {source} bukan angka: {value!r}")


def normalize_row(raw: dict[str, Any]) -> dict[str, Any]:
    missing = sorted(name for name in FIELD_MAP if name not in raw)
    if missing:
        raise BiSyncError(f"Kolom wajib hilang: {', '.join(missing)}")
    values: dict[str, Any] = {}
    for source, column in FIELD_MAP.items():
        value = raw[source]
        if column == "fault_date":
            values[column] = parse_fault_date(value)
        elif column in NUMBER_COLUMNS:
            values[column] = to_number(value, source)
        else:
            values[column] = clean_text(value)
    if not values["fault_code"]:
        raise BiSyncError("fault_code kosong.")
    return values


def validate_batch(items: list[dict[str, Any]], total_count: int | None) -> None:
    if total_count is not None and total_count != len(items):
        raise BiSyncError(f"Jumlah baris {len(items)} tidak sama dengan totalCount {total_count}.")
    duplicated = sorted(code for code, n in Counter(item["fault_code"] for item in items).items() if n > 1)
    if duplicated:
        raise BiSyncError(f"fault_code duplikat: {', '.join(duplicated[:5])}")


def window_from_body(body: dict[str, Any]) -> tuple[date | None, date | None]:
    start = end = None
    for item in body.get("sqlFilterBoList") or []:
        if item.get("visualType") != "date":
            continue
        try:
            parsed = date.fromisoformat(str(item.get("value"))[:10])
        except ValueError:
            continue
        if item.get("operator") == ">=":
            start = parsed
        elif item.get("operator") == "<=":
            end = parsed
    return start, end


def record_run(
    db: Session,
    status: str,
    error: str | None = None,
    window_start: date | None = None,
    window_end: date | None = None,
    fetched: int = 0,
    now: datetime | None = None,
) -> BiSyncRun:
    run = BiSyncRun(
        status=status,
        error=error[:2000] if error else None,
        started_at=now or datetime.now(timezone.utc),
        finished_at=datetime.now(timezone.utc),
        window_start=window_start,
        window_end=window_end,
        fetched_count=fetched,
    )
    db.add(run)
    db.commit()
    return run


def load_existing(db: Session, codes: list[str]) -> dict[str, BiFault]:
    found: dict[str, BiFault] = {}
    for index in range(0, len(codes), LOAD_CHUNK):
        chunk = codes[index : index + LOAD_CHUNK]
        for row in db.scalars(select(BiFault).where(BiFault.fault_code.in_(chunk))):
            found[row.fault_code] = row
    return found


def apply_rows(
    db: Session,
    rows: list[dict[str, Any]],
    total_count: int | None,
    window_start: date | None,
    window_end: date | None,
    now: datetime,
    guard_missing: bool = True,
) -> SyncResult:
    items = [(normalize_row(raw), raw) for raw in rows]
    validate_batch([values for values, _ in items], total_count)
    codes = {values["fault_code"] for values, _ in items}
    existing = load_existing(db, sorted(codes))
    inserted = updated = restored = marked = 0

    for values, raw in items:
        row = existing.get(values["fault_code"])
        if row is None:
            db.add(BiFault(**values, raw=raw, first_seen_at=now, last_seen_at=now, data_changed_at=now))
            inserted += 1
            continue
        changed = row.raw != raw or any(getattr(row, column) != value for column, value in values.items())
        if changed:
            for column, value in values.items():
                setattr(row, column, value)
            row.raw = raw
            row.data_changed_at = now
            updated += 1
        if row.source_missing_at is not None:
            row.source_missing_at = None
            restored += 1
        row.last_seen_at = now

    db.flush()

    if items and window_start and window_end:
        low = datetime.combine(window_start, time.min)
        high = datetime.combine(window_end + timedelta(days=1), time.min)
        candidates = list(
            db.scalars(
                select(BiFault).where(
                    BiFault.fault_date >= low,
                    BiFault.fault_date < high,
                    BiFault.source_missing_at.is_(None),
                )
            )
        )
        gone = [row for row in candidates if row.fault_code not in codes]
        if guard_missing and len(gone) > MASS_MISSING_MIN and len(gone) > len(candidates) * MASS_MISSING_RATIO:
            raise BiSyncError(
                f"Terlalu banyak baris hilang sekaligus ({len(gone)} dari {len(candidates)} baris aktif di jendela). "
                "Ditolak sebagai pengaman."
            )
        for row in gone:
            row.source_missing_at = now
            marked += 1

    run = BiSyncRun(
        status="success",
        started_at=now,
        finished_at=datetime.now(timezone.utc),
        window_start=window_start,
        window_end=window_end,
        fetched_count=len(items),
        inserted_count=inserted,
        updated_count=updated,
        restored_count=restored,
        missing_count=marked,
    )
    db.add(run)
    db.flush()
    return SyncResult(run.id, len(items), inserted, updated, restored, marked)


def sync_rows(
    db: Session,
    rows: list[dict[str, Any]],
    total_count: int | None = None,
    window_start: date | None = None,
    window_end: date | None = None,
    now: datetime | None = None,
    guard_missing: bool = True,
) -> SyncResult:
    now = now or datetime.now(timezone.utc)
    try:
        result = apply_rows(db, rows, total_count, window_start, window_end, now, guard_missing)
        db.commit()
        return result
    except BiSyncError as exc:
        db.rollback()
        record_run(db, "failed", str(exc), window_start, window_end, len(rows), now)
        raise
    except Exception:
        db.rollback()
        raise