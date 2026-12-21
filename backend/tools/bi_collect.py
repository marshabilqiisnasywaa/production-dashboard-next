import argparse
import asyncio
import json
import os
import secrets
import socket
import sys
import threading
import time
import webbrowser
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import httpx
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
from app.services import bi_sso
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
    parser.add_argument("--sso-login", action="store_true", help="Login SSO lewat browser di PC ini (dipakai tombol Login SSO di Machine issues), lalu sinkron.")
    parser.add_argument("--sso-wait", type=int, default=bi_sso.LOGIN_TIMEOUT, help="Batas tunggu (detik) login di browser untuk --sso-login.")
    args = parser.parse_args()
    if args.refresh and args.no_browser:
        parser.error("--refresh tidak bisa dipakai bersama --no-browser.")
    if args.sso_login and (args.login or args.no_browser):
        parser.error("--sso-login tidak bisa dipakai bersama --login atau --no-browser.")
    return args


def log(message: str) -> None:
    line = f"{datetime.now().isoformat(timespec='seconds')} {message}"
    print(line)
    ROOT.mkdir(parents=True, exist_ok=True)
    with LOG_FILE.open("a", encoding="utf-8") as handle:
        handle.write(line + "\n")


def acquire_lock() -> bool:
    ROOT.mkdir(parents=True, exist_ok=True)
    if LOCK_FILE.exists():
        try:
            owner = int(LOCK_FILE.read_text().strip() or 0)
        except (OSError, ValueError):
            owner = 0
        if time.time() - LOCK_FILE.stat().st_mtime > LOCK_MAX_AGE or not bi_sso.pid_alive(owner):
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


def capture_session(headless: bool, wait: int, fallback_body: dict | None = None, start_url: str | None = None):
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
                page.goto(start_url or DASHBOARD_URL, wait_until="domcontentloaded")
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


def sso_session(args, allow_user_change: bool = False):
    try:
        url = bi_sso.activate_url(DASHBOARD_URL)
    except (bi_sso.SsoTokenError, httpx.HTTPError, ValueError) as exc:
        log(f"Token SSO BI tidak bisa dipakai: {exc.__class__.__name__}")
        return None
    if url is None:
        return None
    previous = load_session(SESSION_FILE)
    try:
        session = capture_session(headless=True, wait=args.refresh_wait, fallback_body=(previous or {}).get("body"), start_url=url)
    except Exception as exc:
        log(f"Membuka BI lewat token SSO gagal: {exc.__class__.__name__}")
        return None
    if session is None:
        log("Token SSO valid, tapi request data BI tidak terlihat.")
        return None
    ensure_same_user(previous, session, allow_user_change or args.allow_user_change)
    save_session(SESSION_FILE, session)
    log("Sesi BI diperbarui lewat token SSO.")
    return session


def refresh_session(args):
    session = sso_session(args)
    if session is not None:
        return session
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
        notify(f"Sinkron BI berhenti: {message} Klik Login SSO di Admin > Tracking Problem > Machine issues dari PC server.")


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
    days = bi_sso.reminder_due()
    if days:
        notify(f"Login SSO BI habis dalam {days} hari. Klik Login SSO di Admin > Tracking Problem > Machine issues supaya sinkron tidak berhenti.")
    return 0


CALLBACK_PAGE = (
    "<!doctype html><meta charset='utf-8'><title>Login SSO BI</title>"
    "<p style='font:16px sans-serif;margin:40px'>Login SSO BI berhasil. Tab ini boleh ditutup.</p>"
).encode("utf-8")


class SsoLoginFailed(Exception):
    def __init__(self, detail: str):
        super().__init__(detail)
        self.detail = detail


def start_callback_server(result: dict):
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            query = parse_qs(urlsplit(self.path).query)
            if not result and ("code" in query or "error" in query):
                result.update({key: values[0] for key, values in query.items()})
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.end_headers()
                self.wfile.write(CALLBACK_PAGE)
                return
            self.send_response(204)
            self.end_headers()

        def log_message(self, *args):
            return

    family, _, _, _, address = socket.getaddrinfo("localhost", 0, type=socket.SOCK_STREAM)[0]

    class Server(ThreadingHTTPServer):
        address_family = family

    server = Server((address[0], 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, server.server_address[1]


def open_in_browser(url: str) -> None:
    if sys.platform == "win32":
        os.startfile(url)
    elif not webbrowser.open(url):
        raise OSError("browser")


def sso_browser_login(wait: int) -> None:
    verifier, challenge = bi_sso.pkce_pair()
    state = secrets.token_hex(16)
    result: dict = {}
    server, port = start_callback_server(result)
    redirect_uri = f"http://localhost:{port}/callback"
    try:
        try:
            open_in_browser(bi_sso.authorize_url(redirect_uri, state, challenge))
        except OSError as exc:
            raise SsoLoginFailed("browser") from exc
        bi_sso.write_state(status="waiting_login")
        log("Halaman login SSO dibuka di browser, menunggu login.")
        deadline = time.time() + wait
        while time.time() < deadline and not result:
            time.sleep(0.5)
    finally:
        server.shutdown()
        server.server_close()
    if not result:
        raise SsoLoginFailed("timeout")
    if "code" not in result:
        raise SsoLoginFailed("denied")
    if result.get("state") != state:
        raise SsoLoginFailed("state")
    try:
        bi_sso.exchange_code(result["code"], verifier, redirect_uri)
    except (bi_sso.SsoTokenError, httpx.HTTPError, ValueError) as exc:
        log(f"Tukar kode SSO gagal: {exc}")
        raise SsoLoginFailed("exchange") from exc


def finish_sso(status: str, detail: str | None = None) -> None:
    bi_sso.write_state(status=status, detail=detail, finished_at=time.time())


def sso_login(args) -> int:
    log("Login SSO BI dimulai.")
    try:
        sso_browser_login(args.sso_wait)
    except SsoLoginFailed as exc:
        log(f"Login SSO BI gagal: {exc.detail}")
        finish_sso("failed", exc.detail)
        return 4
    bi_sso.write_state(status="connecting")
    log("Login SSO BI berhasil, membuka dashboard BI.")
    if sso_session(args, allow_user_change=True) is None:
        finish_sso("failed", "bi_not_opened")
        return 4
    code = run(args)
    finish_sso("success" if code == 0 else "failed", None if code == 0 else "sync_failed")
    return code


def main() -> int:
    args = parse_args()
    if args.sso_login:
        state = bi_sso.read_json(bi_sso.STATE_FILE) or {}
        if state.get("status") != "starting":
            bi_sso.write_state(status="starting", detail=None, requested_by="terminal", started_at=time.time(), finished_at=None)
        bi_sso.write_state(pid=os.getpid())
        deadline = time.time() + 120
        while not acquire_lock():
            if time.time() > deadline:
                finish_sso("failed", "busy")
                return 1
            time.sleep(3)
    elif not acquire_lock():
        print("Collector lain sedang berjalan, dilewati.")
        return 0
    try:
        return sso_login(args) if args.sso_login else run(args)
    except BiIdentityError as exc:
        report_auth_required(window_for(args.days), str(exc))
        if args.sso_login:
            finish_sso("failed", "sync_failed")
        return 4
    except Exception as exc:
        log(f"ERROR tak terduga: {exc.__class__.__name__}: {str(exc)[:200]}")
        if args.sso_login:
            finish_sso("failed", "error")
        return 5
    finally:
        LOCK_FILE.unlink(missing_ok=True)


if __name__ == "__main__":
    sys.exit(main())
