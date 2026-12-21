import base64
import hashlib
import json
import os
import secrets
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlencode

import httpx

ROOT = Path(__file__).resolve().parents[2] / ".local" / "bigdata"
TOKEN_FILE = ROOT / "sso_tokens.json"
STATE_FILE = ROOT / "sso_login.json"
SSO_BASE = "https://sso.myoas.com/siam"
CLIENT_ID = "openclaw-desktop"
LOGIN_TIMEOUT = 300
RUNNING = ("starting", "waiting_login", "connecting")
STALE_AFTER = LOGIN_TIMEOUT + 480
LAUNCH_GRACE = 60
MARGIN = 300
REMIND_BEFORE = 3 * 24 * 3600


class SsoTokenError(Exception):
    pass


def pid_alive(pid: int | None) -> bool:
    if not pid or pid <= 0:
        return False
    if sys.platform == "win32":
        import ctypes

        kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
        handle = kernel32.OpenProcess(0x1000, False, int(pid))
        if not handle:
            return ctypes.get_last_error() == 5
        try:
            code = ctypes.c_ulong()
            if not kernel32.GetExitCodeProcess(handle, ctypes.byref(code)):
                return True
            return code.value == 259
        finally:
            kernel32.CloseHandle(handle)
    try:
        os.kill(int(pid), 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    return True


def write_json(path: Path, data: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + ".tmp")
    temp.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    os.replace(temp, path)


def read_json(path: Path) -> dict[str, Any] | None:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    return data if isinstance(data, dict) else None


def pkce_pair() -> tuple[str, str]:
    verifier = secrets.token_urlsafe(64)
    digest = hashlib.sha256(verifier.encode("ascii")).digest()
    return verifier, base64.urlsafe_b64encode(digest).decode("ascii").rstrip("=")


def authorize_url(redirect_uri: str, state: str, challenge: str) -> str:
    return f"{SSO_BASE}/oauth2.0/authorize?" + urlencode({
        "client_id": CLIENT_ID,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "state": state,
        "code_challenge": challenge,
        "code_challenge_method": "S256",
    })


def post_form(path: str, data: dict[str, str]) -> httpx.Response:
    return httpx.post(f"{SSO_BASE}/oauth2.0/{path}", data=data, timeout=15)


def parse_token(text: str, previous: dict[str, Any] | None = None) -> dict[str, Any]:
    text = text.strip()
    try:
        data = json.loads(text)
    except ValueError:
        data = {key: values[0] for key, values in parse_qs(text).items()}
    if not isinstance(data, dict) or not data.get("access_token"):
        raise SsoTokenError("Respons token SSO tidak berisi access_token.")
    now = time.time()
    token = {
        "access_token": data["access_token"],
        "expire_at": now + int(data.get("expires") or data.get("expires_in") or 43200),
        "refresh_token": data.get("refresh_token"),
        "refresh_expire_at": now + int(data.get("refresh_expires") or data.get("refresh_expires_in") or 30 * 24 * 3600),
    }
    if not token["refresh_token"] and previous:
        token["refresh_token"] = previous.get("refresh_token")
        token["refresh_expire_at"] = previous.get("refresh_expire_at", 0)
    return token


def load_tokens() -> dict[str, Any] | None:
    data = read_json(TOKEN_FILE)
    return data if data and data.get("access_token") else None


def exchange_code(code: str, verifier: str, redirect_uri: str) -> dict[str, Any]:
    response = post_form("accessToken", {
        "grant_type": "authorization_code",
        "code": code,
        "redirect_uri": redirect_uri,
        "client_id": CLIENT_ID,
        "code_verifier": verifier,
    })
    if response.status_code >= 300:
        raise SsoTokenError(f"Tukar kode SSO gagal: HTTP {response.status_code}.")
    token = parse_token(response.text)
    write_json(TOKEN_FILE, token)
    return token


def refresh(token: dict[str, Any]) -> dict[str, Any] | None:
    if not token.get("refresh_token") or time.time() > token.get("refresh_expire_at", 0) - MARGIN:
        return None
    response = post_form("refreshToken", {
        "grant_type": "refresh_token",
        "refresh_token": token["refresh_token"],
        "client_id": CLIENT_ID,
    })
    if response.status_code >= 300:
        return None
    fresh = parse_token(response.text, token)
    write_json(TOKEN_FILE, fresh)
    return fresh


def access_token(force_refresh: bool = False) -> str | None:
    token = load_tokens()
    if token is None:
        return None
    if force_refresh or time.time() > token.get("expire_at", 0) - MARGIN:
        token = refresh(token)
    return token["access_token"] if token else None


def activate_url(target_url: str) -> str | None:
    for force in (False, True):
        token = access_token(force_refresh=force)
        if token is None:
            return None
        response = post_form("sessionExchange", {"access_token": token})
        if response.status_code == 401 and not force:
            continue
        if response.status_code >= 300:
            raise SsoTokenError(f"sessionExchange gagal: HTTP {response.status_code}.")
        url = response.json().get("activate_url")
        if not url or not str(url).startswith("https://"):
            raise SsoTokenError("sessionExchange tidak mengembalikan activate_url.")
        return f"{url}&{urlencode({'redirect': target_url})}"
    return None


def iso(ts: float | None) -> str | None:
    return datetime.fromtimestamp(ts, timezone.utc).isoformat(timespec="seconds") if ts else None


def token_status() -> dict[str, Any]:
    token = load_tokens()
    expires = token.get("refresh_expire_at") if token and token.get("refresh_token") else None
    connected = bool(expires and time.time() < expires - MARGIN)
    return {"connected": connected, "expires_at": iso(expires) if connected else None}


def write_state(**fields: Any) -> dict[str, Any]:
    state = read_json(STATE_FILE) or {}
    state.update(fields)
    write_json(STATE_FILE, state)
    return state


def login_state() -> dict[str, Any]:
    state = read_json(STATE_FILE) or {}
    status = state.get("status") or "idle"
    started = state.get("started_at") or 0
    if status in RUNNING:
        pid = state.get("pid")
        age = time.time() - started
        detail = None
        if age > STALE_AFTER:
            detail = "timeout"
        elif pid and not pid_alive(pid):
            detail = "stopped"
        elif not pid and age > LAUNCH_GRACE:
            detail = "launch"
        if detail:
            state = write_state(status="failed", detail=detail, finished_at=time.time())
            status = "failed"
    return {
        "status": status,
        "detail": state.get("detail"),
        "requested_by": state.get("requested_by"),
        "started_at": iso(started),
        "finished_at": iso(state.get("finished_at")),
    }


def is_running() -> bool:
    return login_state()["status"] in RUNNING


def reminder_due() -> int | None:
    token = load_tokens()
    expires = token.get("refresh_expire_at") if token and token.get("refresh_token") else None
    if not expires:
        return None
    left = expires - time.time()
    if left <= 0 or left > REMIND_BEFORE:
        return None
    state = read_json(STATE_FILE) or {}
    if state.get("reminded_for") == int(expires):
        return None
    write_state(reminded_for=int(expires))
    return max(1, round(left / 86400))
