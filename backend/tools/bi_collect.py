import argparse
import asyncio
import json
import os
import sys
import time
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import select

from app.db.session import SessionLocal
from app.models.bi_fault import BiSyncRun
from app.services.bi_client import (
    COOKIE_URL,
    DASHBOARD_URL,
    WIDGET_PATH,
    BiAuthError,
    BiFetchError,
    BiIdentityError,
    ensure_same_user,
    fetch_all,
    load_session,
    save_session,
    session_from_request,
    window_for,
)
from app.services.bi_sync import BiSyncError, record_run, sync_rows
from app.services.teamtalk import send_teamtalk_message

ROOT = Path(__file__).resolve().parents[1] / ".local" / "bigdata"
PROFILE_DIR = ROOT / "profile"
SESSION_FILE = ROOT / "session.json"
LOCK_FILE = ROOT / "collect.lock"
LOG_FILE = ROOT / "collect.log"
LOCK_MAX_AGE = 20 * 60


def parse_args():
    parser = argparse.ArgumentParser(description="Tarik Table Detail BI ke tabel bi_faults.")
    parser.add_argument("--login", action="store_true", help="Buka browser terlihat untuk login TeamTalk dan simpan sesi baru.")
    parser.add_argument("--no-browser", action="store_true", help="Jangan pernah membuka browser. Hanya HTTP dengan sesi tersimpan.")
    parser.add_argument("--days", type=int, default=30, help="Jendela hari terakhir yang ditarik.")
    parser.add_argument("--page-size", type=int, default=500)
    parser.add_argument("--wait", type=int, default=600, help="Batas tunggu (detik) untuk --login.")
    parser.add_argument("--refresh-wait", type=int, default=90, help="Batas tunggu (detik) untuk pembaruan sesi otomatis.")
    parser.add_argument("--refresh", action="store_true", help="Paksa pembaruan sesi lewat browser tak terlihat sebelum menarik data (untuk uji).")
    parser.add_argument("--allow-user-change", action="store_true", help="Izinkan sesi baru dari akun BI yang berbeda dari sesi sebelumnya.")
    parser.add_argument("--accept-missing", action="store_true", help="Lewati pengaman penandaan hilang massal untuk satu putaran.")
    args = parser.parse_args()
    if args.refresh and args.no_browser:
        parser.error("--refresh tidak bisa dipakai bersama --no-browser.")
    return args


def log(message: str) -> None:
    line = f"{datetime.now().isoformat(timespec='seconds')} {message}"
    print(line)
    ROOT.mkdir(parents=True, exist_ok=True)
    with LOG_FILE.open("a", encoding="utf-8") as handle:
        handle.write(line + "\n")


def acquire_lock() -> bool:
    ROOT.mkdir(parents=True, exist_ok=True)
    if LOCK_FILE.exists() and time.time() - LOCK_FILE.stat().st_mtime > LOCK_MAX_AGE:
        LOCK_FILE.unlink(missing_ok=True)
    try:
        fd = os.open(str(LOCK_FILE), os.O_CREAT | os.O_EXCL | os.O_WRONLY)
    except FileExistsError:
        return False
    os.write(fd, str(os.getpid()).encode())
    os.close(fd)
    return True


TALL_VIEWPORT = {"width": 1920, "height": 2400}
ANY_WIDGET_PATH = "getShareChartDisplayData/"
FALLBACK_AFTER = 10
BODY_HOOK = """
(() => {
  const path = "%s";
  const keep = (url, body) => {
    if (String(url).includes(path) && typeof body === "string" && body) window.__biBody = body;
  };
  const open = XMLHttpRequest.prototype.open;
  const send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.__biUrl = url;
    return open.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.send = function (body) {
    keep(this.__biUrl, body);
    return send.call(this, body);
  };
  const originalFetch = window.fetch;
  window.fetch = function (input, init) {
    keep(input && input.url ? input.url : input, init && init.body);
    return originalFetch.apply(this, arguments);
  };
})();
""" % WIDGET_PATH


def read_page_body(page) -> str | None:
    for frame in page.frames:
        try:
            body = frame.evaluate("window.__biBody || null")
        except Exception:
            continue
        if body:
            return body
    return None


def capture_session(headless: bool, wait: int, fallback_body: dict | None = None):
    from playwright.sync_api import Error as PlaywrightError
    from playwright.sync_api import sync_playwright

    PROFILE_DIR.mkdir(parents=True, exist_ok=True)
    captured = {}
    with sync_playwright() as pw:
        sizing = {"viewport": TALL_VIEWPORT} if headless else {"no_viewport": True}
        ctx = pw.chromium.launch_persistent_context(str(PROFILE_DIR), channel="msedge", headless=headless, **sizing)
        try:
            ctx.add_init_script(BODY_HOOK)
            page = ctx.pages[0] if ctx.pages else ctx.new_page()

            def on_request(req):
                if req.method == "POST" and ANY_WIDGET_PATH in req.url:
                    captured.setdefault("dashboard_at", time.time())
                if req.method != "POST" or WIDGET_PATH not in req.url or "request" in captured:
                    return
                if req.post_data:
                    captured["request"] = req
                elif "bare" not in captured:
                    captured["bare"] = req
                    captured["bare_at"] = time.time()
                    log("Isi request data tidak bisa dibaca dari jaringan, mencoba cara lain.")

            page.on("request", on_request)
            try:
                page.goto(DASHBOARD_URL, wait_until="domcontentloaded")
            except PlaywrightError as exc:
                log(f"Peringatan saat membuka dashboard: {exc.__class__.__name__}")
            deadline = time.time() + wait
            enlarged = headless
            req = body = None
            while time.time() < deadline:
                page.wait_for_timeout(1000)
                if "request" in captured:
                    req, body = captured["request"], captured["request"].post_data
                    break
                if "bare" in captured:
                    req = captured["bare"]
                    body = read_page_body(page)
                    if body:
                        log("Isi request diambil dari halaman.")
                        break
                    if fallback_body and time.time() - captured["bare_at"] >= FALLBACK_AFTER:
                        body = json.dumps(fallback_body)
                        log("Isi request memakai sesi sebelumnya.")
                        break
                if not enlarged and "dashboard_at" in captured and time.time() - captured["dashboard_at"] > 5:
                    page.set_viewport_size(TALL_VIEWPORT)
                    enlarged = True
            if req is None or not body:
                return None
            cookies = {item["name"]: item["value"] for item in ctx.cookies([COOKIE_URL])}
            return session_from_request(req.url, req.all_headers(), body, cookies)
        finally:
            ctx.close()


def refresh_session(args):
    previous = load_session(SESSION_FILE)
    try:
        session = capture_session(headless=True, wait=args.refresh_wait, fallback_body=(previous or {}).get("body"))
    except Exception as exc:
        log(f"Pembaruan sesi lewat browser gagal: {exc.__class__.__name__}")
        return None
    if session is not None:
        ensure_same_user(previous, session, args.allow_user_change)
        save_session(SESSION_FILE, session)
        log("Sesi BI diperbarui lewat browser tak terlihat.")
    return session


def last_status() -> str | None:
    with SessionLocal() as db:
        row = db.scalar(select(BiSyncRun).order_by(BiSyncRun.id.desc()).limit(1))
        return row.status if row else None


def notify(message: str) -> None:
    try:
        asyncio.run(send_teamtalk_message(message))
    except Exception as exc:
        log(f"Notifikasi TeamTalk gagal: {exc.__class__.__name__}")


def report_auth_required(window, message: str) -> None:
    previous = last_status()
    with SessionLocal() as db:
        record_run(db, "auth_required", message, window[0], window[1])
    log(f"auth_required: {message}")
    if previous != "auth_required":
        notify(f"Sinkron BI berhenti: {message} Jalankan bi_collect.py --login di PC collector (tambahkan --allow-user-change kalau ganti akun disengaja).")


def report_failure(window, message: str) -> None:
    with SessionLocal() as db:
        record_run(db, "failed", message, window[0], window[1])
    log(f"gagal: {message}")


def run(args) -> int:
    start, end = window_for(args.days)
    window = (start, end)
    session = load_session(SESSION_FILE)

    if args.login:
        log("Mode login: selesaikan login TeamTalk di jendela browser yang terbuka.")
        session_before = session
        session = capture_session(headless=False, wait=args.wait, fallback_body=(session_before or {}).get("body"))
        if session is None:
            log("Login tidak menghasilkan request data Table Detail sampai batas waktu.")
            return 4
        ensure_same_user(session_before, session, args.allow_user_change)
        save_session(SESSION_FILE, session)
        log("Sesi BI tersimpan.")
    elif args.refresh:
        session = refresh_session(args)
        if session is None:
            report_auth_required(window, "Pembaruan sesi manual gagal.")
            return 4

    if session is None:
        session = None if args.no_browser else refresh_session(args)
        if session is None:
            report_auth_required(window, "Belum ada sesi BI yang valid.")
            return 4

    rows = total = None
    for attempt in (1, 2):
        try:
            rows, total = fetch_all(session, args.page_size, start, end)
            break
        except BiAuthError as exc:
            if attempt == 2 or args.no_browser:
                report_auth_required(window, f"Sesi BI ditolak ({exc}).")
                return 4
            log(f"Sesi ditolak ({exc}). Mencoba memperbarui lewat browser.")
            session = refresh_session(args)
            if session is None:
                report_auth_required(window, "Sesi BI habis dan pembaruan otomatis gagal.")
                return 4
        except BiFetchError as exc:
            report_failure(window, str(exc))
            return 3

    previous_status = last_status()
    with SessionLocal() as db:
        try:
            result = sync_rows(db, rows, total, start, end, guard_missing=not args.accept_missing)
        except BiSyncError as exc:
            log(f"DITOLAK: {exc}")
            if previous_status != "failed":
                notify(f"Sinkron BI ditolak: {exc}")
            return 1

    log(
        f"OK run_id={result.run_id} diambil={result.fetched} baru={result.inserted} "
        f"diperbarui={result.updated} dipulihkan={result.restored} ditandai_hilang={result.marked_missing}"
    )
    return 0


def main() -> int:
    args = parse_args()
    if not acquire_lock():
        print("Collector lain sedang berjalan, dilewati.")
        return 0
    try:
        return run(args)
    except BiIdentityError as exc:
        report_auth_required(window_for(args.days), str(exc))
        return 4
    except Exception as exc:
        log(f"ERROR tak terduga: {exc.__class__.__name__}: {str(exc)[:200]}")
        return 5
    finally:
        LOCK_FILE.unlink(missing_ok=True)


if __name__ == "__main__":
    sys.exit(main())
