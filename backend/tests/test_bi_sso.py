import json
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

import httpx
from fastapi import HTTPException

from app.api import bi_sso as api
from app.services import bi_sso

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import bi_collect  # noqa: E402


def response(status_code: int, body) -> SimpleNamespace:
    text = body if isinstance(body, str) else json.dumps(body)
    return SimpleNamespace(status_code=status_code, text=text, json=lambda: json.loads(text))


class BiSsoTests(unittest.TestCase):
    def setUp(self):
        folder = Path(tempfile.mkdtemp())
        for name, value in {"ROOT": folder, "TOKEN_FILE": folder / "t.json", "STATE_FILE": folder / "s.json"}.items():
            patcher = patch.object(bi_sso, name, value)
            patcher.start()
            self.addCleanup(patcher.stop)
        for name, value in {"ROOT": folder, "LOG_FILE": folder / "collect.log"}.items():
            patcher = patch.object(bi_collect, name, value)
            patcher.start()
            self.addCleanup(patcher.stop)

    def save(self, access_left: float, refresh_left: float, refresh_token="rt"):
        now = time.time()
        bi_sso.write_json(bi_sso.TOKEN_FILE, {"access_token": "at", "expire_at": now + access_left, "refresh_token": refresh_token, "refresh_expire_at": now + refresh_left})

    def test_parse_token_formats(self):
        token = bi_sso.parse_token("access_token=a&expires=100&refresh_token=r&refresh_expires=200")
        self.assertEqual((token["access_token"], token["refresh_token"]), ("a", "r"))
        self.assertAlmostEqual(token["refresh_expire_at"] - time.time(), 200, delta=2)
        kept = bi_sso.parse_token(json.dumps({"access_token": "b", "expires_in": 50}), {"refresh_token": "old", "refresh_expire_at": 9})
        self.assertEqual((kept["refresh_token"], kept["refresh_expire_at"]), ("old", 9))
        with self.assertRaises(bi_sso.SsoTokenError):
            bi_sso.parse_token("{}")

    def test_valid_access_token_needs_no_request(self):
        self.save(3600, 86400)
        with patch.object(bi_sso, "post_form") as post:
            self.assertEqual(bi_sso.access_token(), "at")
        post.assert_not_called()

    def test_expired_access_token_is_refreshed_and_saved(self):
        self.save(0, 86400)
        with patch.object(bi_sso, "post_form", return_value=response(200, "access_token=new&expires=43200")) as post:
            self.assertEqual(bi_sso.access_token(), "new")
        self.assertEqual(post.call_args.args[0], "refreshToken")
        self.assertEqual(bi_sso.load_tokens()["refresh_token"], "rt")

    def test_expired_refresh_token_means_not_connected(self):
        self.save(0, 10)
        with patch.object(bi_sso, "post_form") as post:
            self.assertIsNone(bi_sso.access_token())
            self.assertIsNone(bi_sso.activate_url("https://bigdata.myoas.com/x"))
        post.assert_not_called()
        self.assertEqual(bi_sso.token_status(), {"connected": False, "expires_at": None})

    def test_activate_url_retries_once_after_401(self):
        self.save(3600, 86400)
        replies = [
            response(401, "{}"),
            response(200, "access_token=fresh&expires=43200"),
            response(200, {"activate_url": "https://sso.myoas.com/siam/activate?token=x"}),
        ]
        with patch.object(bi_sso, "post_form", side_effect=replies):
            url = bi_sso.activate_url("https://bigdata.myoas.com/datav/1")
        self.assertEqual(parse_qs(urlsplit(url).query)["redirect"], ["https://bigdata.myoas.com/datav/1"])

    def test_activate_url_rejects_non_https(self):
        self.save(3600, 86400)
        with patch.object(bi_sso, "post_form", return_value=response(200, {"activate_url": "http://evil/x"})), self.assertRaises(bi_sso.SsoTokenError):
            bi_sso.activate_url("https://bigdata.myoas.com/x")

    def test_stale_running_login_becomes_failed(self):
        bi_sso.write_state(status="waiting_login", started_at=time.time() - bi_sso.STALE_AFTER - 1)
        state = bi_sso.login_state()
        self.assertEqual((state["status"], state["detail"]), ("failed", "timeout"))

    def test_dead_collector_marks_login_stopped(self):
        bi_sso.write_state(status="waiting_login", started_at=time.time(), pid=4242)
        with patch.object(bi_sso, "pid_alive", return_value=False):
            state = bi_sso.login_state()
        self.assertEqual((state["status"], state["detail"]), ("failed", "stopped"))

    def test_live_collector_keeps_running(self):
        bi_sso.write_state(status="starting", started_at=time.time(), pid=4242)
        with patch.object(bi_sso, "pid_alive", return_value=True):
            self.assertEqual(bi_sso.login_state()["status"], "starting")

    def test_collector_that_never_started_is_reported(self):
        bi_sso.write_state(status="starting", started_at=time.time() - bi_sso.LAUNCH_GRACE - 1, pid=None)
        self.assertEqual(bi_sso.login_state()["detail"], "launch")
        bi_sso.write_state(status="starting", started_at=time.time(), pid=None)
        self.assertEqual(bi_sso.login_state()["status"], "starting")

    def test_pid_alive_for_this_process_and_missing_one(self):
        import os
        self.assertTrue(bi_sso.pid_alive(os.getpid()))
        self.assertFalse(bi_sso.pid_alive(None))
        self.assertFalse(bi_sso.pid_alive(999999))

    def test_reminder_once_within_three_days(self):
        self.save(3600, 2 * 86400)
        self.assertEqual(bi_sso.reminder_due(), 2)
        self.assertIsNone(bi_sso.reminder_due())
        self.save(3600, 10 * 86400)
        self.assertIsNone(bi_sso.reminder_due())

    def test_login_endpoint_starts_collector_once(self):
        admin = SimpleNamespace(name="Admin BI")
        with patch.object(api, "launch_login") as launch:
            out = api.sso_login(admin)
            self.assertEqual((out.login.status, out.login.requested_by), ("starting", "Admin BI"))
            with self.assertRaises(HTTPException) as busy:
                api.sso_login(admin)
        self.assertEqual(busy.exception.status_code, 409)
        launch.assert_called_once()

    def test_launch_failure_is_reported(self):
        with patch.object(api, "launch_login", side_effect=OSError), self.assertRaises(HTTPException):
            api.sso_login(SimpleNamespace(name="Admin"))
        self.assertEqual(bi_sso.login_state()["detail"], "launch")

    def test_browser_login_receives_code_on_localhost(self):
        def browser(url):
            query = parse_qs(urlsplit(url).query)
            target = f"{query['redirect_uri'][0]}?code=ST-1&state={query['state'][0]}"
            threading.Thread(target=lambda: httpx.get(target, timeout=5)).start()

        with patch.object(bi_collect, "open_in_browser", side_effect=browser), patch.object(bi_sso, "exchange_code") as exchange:
            bi_collect.sso_browser_login(10)
        code, verifier, redirect_uri = exchange.call_args.args
        self.assertEqual(code, "ST-1")
        self.assertTrue(redirect_uri.startswith("http://localhost:"))
        self.assertEqual(bi_sso.read_json(bi_sso.STATE_FILE)["status"], "waiting_login")

    def test_browser_login_reports_denied_and_wrong_state(self):
        for params, detail in (("error=access_denied", "denied"), ("code=ST-1&state=wrong", "state")):
            def browser(url, params=params):
                redirect = parse_qs(urlsplit(url).query)["redirect_uri"][0]
                threading.Thread(target=lambda: httpx.get(f"{redirect}?{params}", timeout=5)).start()

            with self.subTest(detail=detail), patch.object(bi_collect, "open_in_browser", side_effect=browser), self.assertRaises(bi_collect.SsoLoginFailed) as failed:
                bi_collect.sso_browser_login(10)
            self.assertEqual(failed.exception.detail, detail)

    def test_browser_that_cannot_open_fails_fast(self):
        with patch.object(bi_collect, "open_in_browser", side_effect=OSError), self.assertRaises(bi_collect.SsoLoginFailed) as failed:
            bi_collect.sso_browser_login(10)
        self.assertEqual(failed.exception.detail, "browser")

if __name__ == "__main__":
    unittest.main()
