from datetime import date
from unittest import TestCase

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.api.bi_fault_edits import router as edit_router
from app.api.bi_faults import router as read_router
from app.api.deps import get_current_admin
from app.db.session import get_db
from app.models.abnormal_category import AbnormalCategory
from app.models.bi_fault import BiFault, BiFaultEdit, BiSyncRun
from app.services.bi_sync import sync_rows
from tests.test_bi_faults_api import FROM, TO, make_row


class Admin:
    name = "Admin Satu"


class BiFaultEditTests(TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        for model in (BiFault, BiSyncRun, BiFaultEdit, AbnormalCategory):
            model.__table__.create(self.engine)
        self.db = Session(self.engine, expire_on_commit=False)
        self.admin_on = True
        app = FastAPI()
        app.include_router(read_router, prefix="/api")
        app.include_router(edit_router, prefix="/api")
        app.dependency_overrides[get_db] = lambda: self.db
        app.dependency_overrides[get_current_admin] = lambda: Admin()
        self.app = app
        self.client = TestClient(app)
        one = AbnormalCategory(level=1, code="P", name="Planning Losses")
        self.db.add(one)
        self.db.flush()
        two = AbnormalCategory(level=2, code="P01", name="Ramp Up Losses", parent_id=one.id)
        self.db.add(two)
        self.db.flush()
        self.db.add(AbnormalCategory(level=3, code="P01-01", name="New Operator", parent_id=two.id))
        self.db.commit()
        sync_rows(self.db, [make_row("A", pending_memo="bi memo", GNTYTD7nSlk0AXF0="DM4")], total_count=1)

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def read(self, **params):
        query = {"from": FROM.isoformat(), "to": TO.isoformat(), **params}
        return self.client.get("/api/public/bi-faults", params=query).json()["items"]

    def patch(self, code="A", **body):
        return self.client.patch(f"/api/bi-faults/{code}", json=body)

    def test_edit_replaces_value_and_marks_field(self):
        response = self.patch(pendingMemo="  catatan baru  ")
        self.assertEqual(response.status_code, 200)
        item = self.read()[0]
        self.assertEqual(item["pendingMemo"], "catatan baru")
        self.assertEqual(item["edited"], ["pending_memo"])
        self.assertEqual(item["bi"], {"pending_memo": "bi memo"})
        self.assertEqual(item["editedBy"], "Admin Satu")
        self.assertEqual(item["biChanged"], [])

    def test_edit_survives_sync_and_flags_bi_change(self):
        self.patch(pendingMemo="catatan saya")
        sync_rows(self.db, [make_row("A", pending_memo="bi memo v2", GNTYTD7nSlk0AXF0="DM4")], total_count=1)
        item = self.read()[0]
        self.assertEqual(item["pendingMemo"], "catatan saya")
        self.assertEqual(item["bi"]["pending_memo"], "bi memo v2")
        self.assertEqual(item["biChanged"], ["pending_memo"])

    def test_resending_same_value_accepts_new_bi_baseline(self):
        self.patch(pendingMemo="catatan saya")
        sync_rows(self.db, [make_row("A", pending_memo="bi memo v2", GNTYTD7nSlk0AXF0="DM4")], total_count=1)
        self.patch(pendingMemo="catatan saya")
        self.assertEqual(self.read()[0]["biChanged"], [])

    def test_bi_catching_up_to_edit_is_not_a_conflict(self):
        self.patch(pendingMemo="sama")
        sync_rows(self.db, [make_row("A", pending_memo="sama", GNTYTD7nSlk0AXF0="DM4")], total_count=1)
        self.assertEqual(self.read()[0]["biChanged"], [])

    def test_null_resets_field_to_bi_value(self):
        self.patch(pendingMemo="catatan saya")
        self.patch(pendingMemo=None)
        item = self.read()[0]
        self.assertEqual(item["pendingMemo"], "bi memo")
        self.assertEqual(item["edited"], [])
        self.assertEqual(self.db.query(BiFaultEdit).count(), 0)

    def test_blank_clears_field_on_purpose(self):
        self.patch(pendingMemo="   ")
        item = self.read()[0]
        self.assertIsNone(item["pendingMemo"])
        self.assertEqual(item["edited"], ["pending_memo"])

    def test_value_equal_to_bi_is_not_an_edit(self):
        self.patch(pendingMemo="bi memo")
        self.assertEqual(self.read()[0]["edited"], [])
        self.assertEqual(self.db.query(BiFaultEdit).count(), 0)

    def test_dm_area_edit_changes_filter_result(self):
        self.patch(dmArea="DM9")
        self.assertEqual([item["faultCode"] for item in self.read(dm_area="DM9")], ["A"])
        self.assertEqual(self.read(dm_area="DM4"), [])

    def test_category_saved_with_labels(self):
        response = self.patch(categoryCodes=["P", "P01", "P01-01"])
        self.assertEqual(response.status_code, 200)
        item = self.read()[0]
        self.assertEqual(item["categoryCodes"], ["P", "P01", "P01-01"])
        self.assertEqual(item["categoryLabels"], ["P-Planning Losses", "P01-Ramp Up Losses", "P01-01-New Operator"])
        self.assertEqual(item["edited"], ["category_codes"])

    def test_invalid_category_rejected_and_nothing_saved(self):
        response = self.patch(categoryCodes=["P", "X99"])
        self.assertEqual(response.status_code, 422)
        self.assertEqual(self.db.query(BiFaultEdit).count(), 0)

    def test_empty_category_clears_it(self):
        self.patch(categoryCodes=["P"])
        self.patch(categoryCodes=[])
        self.assertIsNone(self.read()[0]["categoryCodes"])
        self.assertEqual(self.db.query(BiFaultEdit).count(), 0)

    def test_too_long_text_rejected(self):
        self.assertEqual(self.patch(dmArea="x" * 33).status_code, 422)
        self.assertEqual(self.patch(quesName="x" * 2001).status_code, 422)

    def test_empty_body_and_unknown_ticket(self):
        self.assertEqual(self.patch().status_code, 422)
        self.assertEqual(self.patch(code="NOPE", pendingMemo="x").status_code, 404)

    def test_read_only_fields_cannot_be_edited(self):
        self.patch(dtStatus="Verified", sysCode="HACK", pendingMemo="ok")
        item = self.read()[0]
        self.assertEqual(item["dtStatus"], "Tobe Accepted")
        self.assertEqual(item["sysCode"], "TAC20606")

    def test_status_keeps_following_bi(self):
        self.patch(pendingMemo="catatan saya")
        sync_rows(self.db, [make_row("A", pending_memo="bi memo", GNTYTD7nSlk0AXF0="DM4", TryO9LdLroC9LjTX="Verified")], total_count=1)
        self.assertEqual(self.read()[0]["dtStatus"], "Verified")

    def test_reset_removes_all_edits(self):
        self.patch(pendingMemo="x", categoryCodes=["P"])
        response = self.client.delete("/api/bi-faults/A/edits")
        self.assertEqual(response.status_code, 200)
        item = self.read()[0]
        self.assertEqual(item["pendingMemo"], "bi memo")
        self.assertIsNone(item["categoryCodes"])
        self.assertEqual(self.db.query(BiFaultEdit).count(), 0)

    def test_edit_on_missing_ticket_is_kept(self):
        self.patch(pendingMemo="catatan saya")
        sync_rows(self.db, [make_row("B")], total_count=1, window_start=FROM, window_end=TO)
        shown = {item["faultCode"]: item for item in self.read(include_missing="true")}
        self.assertTrue(shown["A"]["sourceMissing"])
        self.assertEqual(shown["A"]["pendingMemo"], "catatan saya")

    def test_requires_admin(self):
        self.app.dependency_overrides.pop(get_current_admin)
        client = TestClient(self.app)
        self.assertIn(client.patch("/api/bi-faults/A", json={"pendingMemo": "x"}).status_code, (401, 403))
        self.assertIn(client.delete("/api/bi-faults/A/edits").status_code, (401, 403))
