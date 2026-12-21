from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import HTTPException

JAKARTA = ZoneInfo("Asia/Jakarta")
FUTURE_TOLERANCE = timedelta(minutes=5)


def clean_text(value: str | None) -> str | None:
    return (value or "").strip() or None


def parse_local(value: str | None) -> datetime | None:
    text = (value or "").strip()
    if not text:
        return None
    try:
        parsed = datetime.fromisoformat(text)
    except ValueError:
        return None
    return parsed.replace(tzinfo=JAKARTA) if parsed.tzinfo is None else parsed


def apply_status(summary, status: str, resolved_at: str | None = None, now: datetime | None = None) -> None:
    now = now or datetime.now(timezone.utc)
    if status != "resolved":
        summary.resolved_at = None
        summary.resolved_recorded_at = None
        summary.status = status
        return

    newly_resolved = summary.status != "resolved"
    if not clean_text(summary.solution):
        raise HTTPException(status_code=400, detail="Solusi wajib diisi sebelum menandai masalah selesai.")
    if newly_resolved and not clean_text(summary.cause):
        raise HTTPException(status_code=400, detail="Penyebab wajib diisi sebelum menandai masalah selesai.")

    if newly_resolved or resolved_at:
        finished = parse_local(resolved_at) if resolved_at else now
        if finished is None:
            raise HTTPException(status_code=422, detail="Format waktu selesai tidak valid.")
        occurred = parse_local(summary.occurred_at)
        if occurred is not None and finished < occurred:
            raise HTTPException(status_code=422, detail="Waktu selesai tidak boleh lebih awal dari jam terjadi.")
        if finished > now + FUTURE_TOLERANCE:
            raise HTTPException(status_code=422, detail="Waktu selesai tidak boleh melewati waktu sekarang.")
        summary.resolved_at = finished
        summary.resolved_recorded_at = now
    summary.status = "resolved"


def duration_minutes(summary) -> int | None:
    resolved = getattr(summary, "resolved_at", None)
    if summary.status != "resolved" or resolved is None:
        return None
    occurred = parse_local(getattr(summary, "occurred_at", None))
    if occurred is None:
        return None
    if resolved.tzinfo is None:
        resolved = resolved.replace(tzinfo=timezone.utc)
    return max(int((resolved - occurred).total_seconds() // 60), 0)


def resolution_fields(summary) -> dict:
    return {
        "cause": getattr(summary, "cause", None),
        "resolved_at": getattr(summary, "resolved_at", None) if summary.status == "resolved" else None,
        "duration_minutes": duration_minutes(summary),
    }
