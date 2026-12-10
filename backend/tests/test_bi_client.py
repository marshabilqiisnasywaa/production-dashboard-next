import json
from datetime import date
from unittest import TestCase

import httpx

from app.services.bi_client import (
    BiAuthError,
    BiFetchError,
    BiIdentityError,
    build_body,
    ensure_same_user,
    fetch_all,
    load_session,
    save_session,
    session_from_request,
    session_user,
    window_for,
)

BASE_BODY = {
    "orders": [{"column": "sum(fault_time)", "direction": "asc", "sortTime": 1}],
    "pageSize": 100,
    "page": 1,
    "widgetId": 2552364,
    "sqlFilterBoList": [
        {"name": "x", "visualType": "string", "operator": "in", "value": ["a"]},
        {"name": "d", "visualType": "date", "operator": ">=", "value": "2026-12-08"},
        {"name": "d", "visualType": "date", "operator": "<=", "value": "2026-12-09"},
    ],
}


def make_session(**over):
    session = {
        "url": "https://bigdata.example/datav-api/v3/widgets/getShareChartDisplayData/2552364",
        "headers": {"authorization": "Bearer TOKEN", "content-type": "application/json"},
        "cookies": {"DMGBI_TOKEN": "TOKEN"},
        "body": BASE_BODY,
    }
    session.update(over)
    return session


def paged_transport(total, seen=None):
    codes = [f"EAM{index:04d}" for index in range(total)]

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        if seen is not None:
            seen.append((request.headers, body))
        size, page = body["pageSize"], body["page"]
        chunk = codes[(page - 1) * size : page * size]
        return httpx.Response(200, json={"payload": {"pageNo": page, "pageSize": size, "totalCount": total, "resultList": [{"fault_code": code} for code in chunk]}})

    return httpx.MockTransport(handler)


class BiClientTests(TestCase):
    def test_fetches_every_page_in_order(self):
        rows, total = fetch_all(make_session(), page_size=10, transport=paged_transport(25))
        self.assertEqual(total, 25)
        self.assertEqual([row["fault_code"] for row in rows], [f"EAM{index:04d}" for index in range(25)])

    def test_single_page_when_page_size_is_large(self):
        seen = []
        rows, total = fetch_all(make_session(), page_size=500, transport=paged_transport(36, seen))
        self.assertEqual((len(rows), total, len(seen)), (36, 36, 1))

    def test_request_carries_token_cookie_and_overrides(self):
        seen = []
        fetch_all(make_session(), page_size=10, start=date(2026, 12, 4), end=date(2026, 12, 11), transport=paged_transport(5, seen))
        headers, body = seen[0]
        self.assertEqual(headers["authorization"], "Bearer TOKEN")
        self.assertEqual(headers["cookie"], "DMGBI_TOKEN=TOKEN")
        self.assertEqual(body["orders"][0]["column"], "fault_code")
        dates = [item["value"] for item in body["sqlFilterBoList"] if item["visualType"] == "date"]
        self.assertEqual(dates, ["2026-12-04", "2026-12-11"])
        self.assertEqual(BASE_BODY["sqlFilterBoList"][1]["value"], "2026-12-08")

    def test_empty_result_returns_no_rows(self):
        rows, total = fetch_all(make_session(), transport=paged_transport(0))
        self.assertEqual((rows, total), ([], 0))

    def test_unauthorized_status_raises_auth_error(self):
        transport = httpx.MockTransport(lambda request: httpx.Response(401))
        with self.assertRaises(BiAuthError):
            fetch_all(make_session(), transport=transport)

    def test_html_response_raises_auth_error(self):
        transport = httpx.MockTransport(lambda request: httpx.Response(200, text="<html>login</html>"))
        with self.assertRaises(BiAuthError):
            fetch_all(make_session(), transport=transport)

    def test_json_without_payload_raises_auth_error(self):
        transport = httpx.MockTransport(lambda request: httpx.Response(200, json={"code": 401, "message": "expired"}))
        with self.assertRaises(BiAuthError):
            fetch_all(make_session(), transport=transport)

    def test_server_error_raises_fetch_error(self):
        transport = httpx.MockTransport(lambda request: httpx.Response(500))
        with self.assertRaises(BiFetchError):
            fetch_all(make_session(), transport=transport)

    def test_network_error_raises_fetch_error(self):
        def handler(request):
            raise httpx.ConnectTimeout("timeout")

        with self.assertRaises(BiFetchError):
            fetch_all(make_session(), transport=httpx.MockTransport(handler))

    def test_repeated_page_raises_fetch_error(self):
        def handler(request):
            return httpx.Response(200, json={"payload": {"totalCount": 20, "resultList": [{"fault_code": "SAME"}] * 10}})

        with self.assertRaises(BiFetchError):
            fetch_all(make_session(), page_size=10, transport=httpx.MockTransport(handler))

    def test_build_body_does_not_mutate_base(self):
        build_body(BASE_BODY, 3, 20, date(2026, 1, 1), date(2026, 1, 2))
        self.assertEqual(BASE_BODY["page"], 1)
        self.assertEqual(BASE_BODY["orders"][0]["column"], "sum(fault_time)")

    def test_session_from_request_keeps_only_needed_headers(self):
        session = session_from_request(
            "https://x/y",
            {"Authorization": "Bearer T", "Cookie": "secret", "Content-Type": "application/json", "Sec-Fetch-Mode": "cors"},
            json.dumps(BASE_BODY),
            {"a": "b"},
        )
        self.assertEqual(sorted(session["headers"]), ["authorization", "content-type"])
        self.assertEqual(session["cookies"], {"a": "b"})
        self.assertEqual(session["body"]["widgetId"], 2552364)

    def test_session_from_request_requires_authorization(self):
        with self.assertRaises(BiAuthError):
            session_from_request("https://x/y", {"content-type": "application/json"}, json.dumps(BASE_BODY), {})

    def test_session_file_round_trip_and_invalid_file(self):
        import tempfile
        from pathlib import Path

        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "nested" / "session.json"
            self.assertIsNone(load_session(path))
            save_session(path, make_session())
            self.assertEqual(load_session(path)["headers"]["authorization"], "Bearer TOKEN")
            path.write_text("bukan json", encoding="utf-8")
            self.assertIsNone(load_session(path))

    def test_window_for_covers_tomorrow(self):
        start, end = window_for(7)
        self.assertEqual((end - start).days, 7)
        self.assertGreater(end, date.today())

    def test_session_from_request_records_user_from_cookie(self):
        session = session_from_request("https://x/y", {"authorization": "Bearer T"}, json.dumps(BASE_BODY), {"lastUserId": "U1"})
        self.assertEqual(session["user_id"], "U1")
        self.assertEqual(session_user(session), "U1")

    def test_session_user_falls_back_to_cookie_for_old_session_files(self):
        self.assertEqual(session_user({"cookies": {"lastUserId": "U1"}}), "U1")
        self.assertIsNone(session_user({"cookies": {}}))
        self.assertIsNone(session_user(None))

    def test_ensure_same_user_accepts_same_missing_or_allowed_change(self):
        old = {"user_id": "U1", "cookies": {}}
        ensure_same_user(old, {"user_id": "U1", "cookies": {}})
        ensure_same_user(None, {"user_id": "U2", "cookies": {}})
        ensure_same_user(old, {"cookies": {}})
        ensure_same_user(old, {"user_id": "U2", "cookies": {}}, allow_change=True)

    def test_ensure_same_user_rejects_different_account(self):
        with self.assertRaises(BiIdentityError) as ctx:
            ensure_same_user({"user_id": "U1", "cookies": {}}, {"user_id": "U2", "cookies": {}})
        self.assertNotIn("U1", str(ctx.exception))
        self.assertNotIn("U2", str(ctx.exception))
