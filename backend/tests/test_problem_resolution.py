import unittest
from datetime import date, datetime, timezone
from types import SimpleNamespace
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.deps import Principal
from app.api.meetings import set_problem_status
from app.db.base import Base
from app.db.session import engine
from app.models import DmMeetingSession, DmMeetingSummary, Employee, Line, Workshop, WorkshopMeetingSession, WorkshopMeetingSummary
from app.schemas import problemStatusIn
from app.services.problem_resolution import JAKARTA, apply_status, duration_minutes

NOW = datetime(2026, 12, 21, 7, 0, tzinfo=timezone.utc)


def summary(**values):
    base = dict(status="open", solution="Ganti nozzle", cause="Nozzle aus", occurred_at="2026-12-21T08:15", resolved_at=None, resolved_recorded_at=None)
    return SimpleNamespace(**{**base, **values})


class ApplyStatusTests(unittest.TestCase):
    def test_resolve_uses_given_finish_time_and_records_click_time(self):
        sm = summary()
        apply_status(sm, "resolved", "2026-12-21T12:30", now=NOW)
        self.assertEqual(sm.status, "resolved")
        self.assertEqual(sm.resolved_at, datetime(2026, 12, 21, 12, 30, tzinfo=JAKARTA))
        self.assertEqual(sm.resolved_recorded_at, NOW)
        self.assertEqual(duration_minutes(sm), 255)

    def test_resolve_without_time_uses_now(self):
        sm = summary()
        apply_status(sm, "resolved", now=NOW)
        self.assertEqual(sm.resolved_at, NOW)

    def test_cause_required_when_resolving(self):
        for cause in (None, "   "):
            with self.subTest(cause=cause), self.assertRaises(HTTPException) as error:
                apply_status(summary(cause=cause), "resolved", "2026-12-21T12:30", now=NOW)
            self.assertEqual(error.exception.status_code, 400)

    def test_solution_still_required(self):
        with self.assertRaises(HTTPException) as error:
            apply_status(summary(solution=None), "resolved", "2026-12-21T12:30", now=NOW)
        self.assertEqual(error.exception.status_code, 400)

    def test_finish_before_occurrence_rejected(self):
        with self.assertRaises(HTTPException) as error:
            apply_status(summary(), "resolved", "2026-12-21T08:00", now=NOW)
        self.assertEqual(error.exception.status_code, 422)

    def test_finish_in_future_rejected(self):
        with self.assertRaises(HTTPException) as error:
            apply_status(summary(), "resolved", "2026-12-21T14:10", now=NOW)
        self.assertEqual(error.exception.status_code, 422)

    def test_invalid_time_rejected(self):
        with self.assertRaises(HTTPException) as error:
            apply_status(summary(), "resolved", "kemarin", now=NOW)
        self.assertEqual(error.exception.status_code, 422)

    def test_reopen_clears_times_and_keeps_cause(self):
        sm = summary()
        apply_status(sm, "resolved", "2026-12-21T12:30", now=NOW)
        apply_status(sm, "open", now=NOW)
        self.assertEqual((sm.status, sm.resolved_at, sm.resolved_recorded_at, sm.cause), ("open", None, None, "Nozzle aus"))
        self.assertIsNone(duration_minutes(sm))

    def test_legacy_resolved_row_without_cause_can_keep_status(self):
        old_time = datetime(2026, 11, 1, 3, 0, tzinfo=timezone.utc)
        sm = summary(status="resolved", cause=None, resolved_at=old_time)
        apply_status(sm, "resolved", now=NOW)
        self.assertEqual(sm.resolved_at, old_time)

    def test_duration_unknown_without_occurrence(self):
        sm = summary(occurred_at=None)
        apply_status(sm, "resolved", "2026-12-21T12:30", now=NOW)
        self.assertIsNone(duration_minutes(sm))


class ResolveEndpointTests(unittest.TestCase):
    def setUp(self):
        self.connection = engine.connect()
        self.transaction = self.connection.begin()
        self.addCleanup(self.connection.close)
        self.addCleanup(self.transaction.rollback)
        schema = "test_resolution_" + uuid4().hex
        self.connection.execute(text(f'CREATE SCHEMA "{schema}"'))
        self.connection.execute(text(f'SET LOCAL search_path TO "{schema}"'))
        Base.metadata.create_all(self.connection)
        self.db = Session(self.connection, autoflush=False, expire_on_commit=False, join_transaction_mode="create_savepoint")
        self.addCleanup(self.db.close)
        self.pic = Employee(employee_no="PIC1", name="Pic Satu", role="member", dept="PROD", must_change_password=False)
        workshop = Workshop(name="Test Workshop")
        self.db.add_all([self.pic, workshop])
        self.db.flush()
        self.line = Line(workshop_id=workshop.id, code="TEST0", name="Line 0")
        self.db.add(self.line)
        self.db.flush()
        self.dm = DmMeetingSession(line_id=self.line.id, date=date(2026, 12, 21), session_type="during_1", session_number=1, scheduled_time="10:00")
        self.ws = WorkshopMeetingSession(workshop_id=workshop.id, date=date(2026, 12, 21), scheduled_time="16:00")
        self.db.add_all([self.dm, self.ws])
        self.db.commit()

    def problem(self, workshop):
        values = dict(problem="Glue kurang", pic_id=self.pic.id, pic_name=self.pic.name, line_code=self.line.code, occurred_at="2026-12-21T08:15", status="open")
        sm = WorkshopMeetingSummary(session_id=self.ws.id, **values) if workshop else DmMeetingSummary(session_id=self.dm.id, line_id=self.line.id, **values)
        self.db.add(sm)
        self.db.commit()
        return -sm.id if workshop else sm.id

    def test_one_request_saves_cause_solution_and_finish_time(self):
        for workshop in (False, True):
            with self.subTest(workshop=workshop):
                problem_id = self.problem(workshop)
                payload = problemStatusIn(status="resolved", cause=" Nozzle aus ", solution=" Ganti nozzle ", resolvedAt="2026-12-21T09:45")
                out = set_problem_status(problem_id, payload, self.db, Principal(employee=self.pic))
                self.assertEqual((out.status, out.cause, out.solution, out.duration_minutes), ("resolved", "Nozzle aus", "Ganti nozzle", 90))
                self.assertEqual(out.resolved_at, datetime(2026, 12, 21, 9, 45, tzinfo=JAKARTA))

    def test_missing_cause_is_rejected_for_both_sources(self):
        for workshop in (False, True):
            with self.subTest(workshop=workshop), self.assertRaises(HTTPException) as error:
                set_problem_status(self.problem(workshop), problemStatusIn(status="resolved", solution="Ganti nozzle"), self.db, Principal(employee=self.pic))
            self.assertEqual(error.exception.status_code, 400)


if __name__ == "__main__":
    unittest.main()
