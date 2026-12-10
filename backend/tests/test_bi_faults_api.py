from datetime import date, datetime, timedelta, timezone
from unittest import TestCase

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.api.bi_faults import router
from app.db.session import get_db
from app.models.abnormal_category import AbnormalCategory
from app.models.bi_fault import BiFault, BiFaultEdit, BiSyncRun
from app.services.bi_sync import record_run, sync_rows

FROM = date(2026, 12, 4)
TO = date(2026, 12, 10)


def make_row(code, **over):
    row = {
        "is_failure_code": "0",
        "failure_name": "General",
        "fault_date": "2026-12-09 10:00:00",
        "TryO9LdLroC9LjTX": "Tobe Accepted",
        "sys_code": "TAC20606",
        "GNTYTD7nSlk0AXF0": "DM4",
        "rpt_user": "A(I1)",
        "fault_code": code,
        "device_code": "N1",
        "device_name": "machine",
        "fault_describe": "x",
        "exe_user": None,
        "ques_name": None,
        "reason_name": None,
        "solution_name": None,
        "pending_memo": None,
        "workshop": "06车间",
        "sum(accept_time)": 0.0,
        "sum(fault_time)": 3.0,
    }
    row.update(over)
    return row


class BiFaultsApiTests(TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        BiFault.__table__.create(self.engine)
        BiSyncRun.__table__.create(self.engine)
        BiFaultEdit.__table__.create(self.engine)
        AbnormalCategory.__table__.create(self.engine)
        self.db = Session(self.engine, expire_on_commit=False)
        app = FastAPI()
        app.include_router(router, prefix="/api")
        app.dependency_overrides[get_db] = lambda: self.db
        self.client = TestClient(app)

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def get(self, **params):
        query = {"from": FROM.isoformat(), "to": TO.isoformat(), **params}
        return self.client.get("/api/public/bi-faults", params=query)

    def test_returns_camel_case_items_inside_range(self):
        sync_rows(self.db, [make_row("A"), make_row("OLD", fault_date="2026-11-01 08:00:00")], total_count=2)
        body = self.get().json()
        self.assertEqual(body["total"], 1)
        item = body["items"][0]
        self.assertEqual(item["faultCode"], "A")
        self.assertEqual(item["dtStatus"], "Tobe Accepted")
        self.assertEqual(item["dmArea"], "DM4")
        self.assertEqual(item["faultTime"], 3.0)
        self.assertFalse(item["sourceMissing"])

    def test_filters_by_workshop_and_dm_area(self):
        sync_rows(self.db, [make_row("A"), make_row("B", GNTYTD7nSlk0AXF0="DM3"), make_row("C", workshop="07车间")], total_count=3)
        self.assertEqual({item["faultCode"] for item in self.get(dm_area="DM3").json()["items"]}, {"B"})
        self.assertEqual({item["faultCode"] for item in self.get(workshop="07车间").json()["items"]}, {"C"})

    def test_missing_rows_hidden_unless_requested(self):
        sync_rows(self.db, [make_row("A"), make_row("B")], total_count=2)
        sync_rows(self.db, [make_row("A")], total_count=1, window_start=FROM, window_end=TO)
        self.assertEqual({item["faultCode"] for item in self.get().json()["items"]}, {"A"})
        shown = self.get(include_missing="true").json()["items"]
        flags = {item["faultCode"]: item["sourceMissing"] for item in shown}
        self.assertEqual(flags, {"A": False, "B": True})

    def test_sorted_newest_first(self):
        sync_rows(self.db, [make_row("A", fault_date="2026-12-05 08:00:00"), make_row("B", fault_date="2026-12-09 08:00:00")], total_count=2)
        self.assertEqual([item["faultCode"] for item in self.get().json()["items"]], ["B", "A"])

    def test_rejects_bad_range(self):
        self.assertEqual(self.get(**{"from": "2026-12-10", "to": "2026-12-01"}).status_code, 400)
        self.assertEqual(self.get(**{"from": "2024-01-01", "to": "2026-12-01"}).status_code, 400)

    def test_status_without_any_run_is_stale(self):
        body = self.client.get("/api/public/bi-faults/status").json()
        self.assertEqual((body["lastStatus"], body["stale"]), (None, True))

    def test_status_after_success_is_fresh(self):
        sync_rows(self.db, [make_row("A")], total_count=1)
        body = self.client.get("/api/public/bi-faults/status").json()
        self.assertEqual((body["lastStatus"], body["stale"], body["lastError"]), ("success", False, None))

    def test_status_reports_auth_required_and_keeps_last_success(self):
        sync_rows(self.db, [make_row("A")], total_count=1)
        record_run(self.db, "auth_required", "Sesi BI habis")
        body = self.client.get("/api/public/bi-faults/status").json()
        self.assertEqual(body["lastStatus"], "auth_required")
        self.assertEqual(body["lastError"], "Sesi BI habis")
        self.assertFalse(body["stale"])
        self.assertIsNotNone(body["lastSuccessAt"])

    def test_status_is_stale_when_last_success_is_old(self):
        sync_rows(self.db, [make_row("A")], total_count=1, now=datetime.now(timezone.utc) - timedelta(hours=3))
        run = self.db.query(BiSyncRun).one()
        run.finished_at = datetime.now(timezone.utc) - timedelta(hours=3)
        self.db.commit()
        self.assertTrue(self.client.get("/api/public/bi-faults/status").json()["stale"])

    def test_list_includes_sync_status(self):
        sync_rows(self.db, [make_row("A")], total_count=1)
        sync = self.get().json()["sync"]
        self.assertEqual((sync["lastStatus"], sync["stale"]), ("success", False))
