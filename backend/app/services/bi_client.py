import json
import time
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import httpx

DASHBOARD_URL = "https://bigdata.myoas.com/datav/displayShare/189845?shareType=tt"
WIDGET_PATH = "getShareChartDisplayData/2552364"
COOKIE_URL = "https://bigdata.myoas.com"
KEEP_HEADERS = (
    "authorization",
    "content-type",
    "lang",
    "accept",
    "accept-language",
    "origin",
    "referer",
    "user-agent",
)
MAX_PAGES = 50


class BiAuthError(Exception):
    pass


class BiFetchError(Exception):
    pass


class BiIdentityError(Exception):
    pass


def window_for(days: int) -> tuple[date, date]:
    end = date.today() + timedelta(days=1)
    start = end - timedelta(days=days)
    return start, end


def session_user(session: dict[str, Any] | None) -> str | None:
    if not session:
        return None
    value = session.get("user_id") or (session.get("cookies") or {}).get("lastUserId")
    return str(value) if value else None


def ensure_same_user(previous: dict[str, Any] | None, current: dict[str, Any], allow_change: bool = False) -> None:
    before, after = session_user(previous), session_user(current)
    if allow_change or not before or not after or before == after:
        return
    raise BiIdentityError(
        "Akun login BI berbeda dari sesi sebelumnya (kemungkinan TeamTalk dipakai akun lain). "
        "Sesi baru tidak disimpan. Pakai --allow-user-change kalau ganti akun memang disengaja."
    )


def session_from_request(url: str, headers: dict[str, str], post_data: str | None, cookies: dict[str, str]) -> dict[str, Any]:
    kept = {name.lower(): value for name, value in headers.items() if name.lower() in KEEP_HEADERS}
    if not kept.get("authorization"):
        raise BiAuthError("Header authorization tidak ditemukan pada request dashboard.")
    if not post_data:
        raise BiAuthError("Body request dashboard kosong.")
    return {
        "url": url,
        "headers": kept,
        "cookies": cookies,
        "user_id": cookies.get("lastUserId"),
        "body": json.loads(post_data),
        "saved_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }


def load_session(path: Path) -> dict[str, Any] | None:
    if not path.exists():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except ValueError:
        return None
    if not isinstance(data, dict) or not data.get("url") or not data.get("headers") or not data.get("body"):
        return None
    return data


def save_session(path: Path, session: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(session, ensure_ascii=False, indent=2), encoding="utf-8")


def build_body(base: dict[str, Any], page_no: int, page_size: int, start: date | None, end: date | None) -> dict[str, Any]:
    body = json.loads(json.dumps(base))
    body["page"] = page_no
    body["pageSize"] = page_size
    body["orders"] = [{"column": "fault_code", "direction": "asc", "sortTime": int(time.time() * 1000)}]
    if start and end:
        for item in body.get("sqlFilterBoList", []):
            if item.get("visualType") == "date":
                if item.get("operator") == ">=":
                    item["value"] = start.isoformat()
                elif item.get("operator") == "<=":
                    item["value"] = end.isoformat()
    return body


def post_page(client: httpx.Client, url: str, headers: dict[str, str], body: dict[str, Any]) -> dict[str, Any]:
    try:
        response = client.post(url, headers=headers, content=json.dumps(body))
    except httpx.HTTPError as exc:
        raise BiFetchError(f"Gagal terhubung ke BI: {exc.__class__.__name__}")
    if response.status_code in (401, 403):
        raise BiAuthError(f"HTTP {response.status_code}, sesi BI ditolak")
    if response.status_code != 200:
        raise BiFetchError(f"HTTP {response.status_code} dari BI")
    try:
        data = response.json()
    except ValueError:
        raise BiAuthError("response bukan JSON, kemungkinan halaman login")
    payload = data.get("payload") if isinstance(data, dict) else None
    if not isinstance(payload, dict) or "resultList" not in payload:
        raise BiAuthError("response tanpa payload data")
    return payload


def fetch_all(
    session: dict[str, Any],
    page_size: int = 500,
    start: date | None = None,
    end: date | None = None,
    transport: httpx.BaseTransport | None = None,
) -> tuple[list[dict[str, Any]], int | None]:
    headers = dict(session["headers"])
    cookies = session.get("cookies") or {}
    if cookies:
        headers["cookie"] = "; ".join(f"{name}={value}" for name, value in cookies.items())
    rows: list[dict[str, Any]] = []
    first_codes: set[Any] = set()
    total = None
    page_no = 1
    with httpx.Client(timeout=30.0, transport=transport) as client:
        while True:
            payload = post_page(client, session["url"], headers, build_body(session["body"], page_no, page_size, start, end))
            total = payload.get("totalCount")
            batch = payload.get("resultList") or []
            if not batch:
                break
            marker = batch[0].get("fault_code")
            if marker in first_codes:
                raise BiFetchError(f"Halaman {page_no} mengulang halaman sebelumnya")
            first_codes.add(marker)
            rows.extend(batch)
            if total is not None and len(rows) >= total:
                break
            page_no += 1
            if page_no > MAX_PAGES:
                raise BiFetchError(f"Melewati batas {MAX_PAGES} halaman")
    return rows, total
