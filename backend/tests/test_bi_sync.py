from datetime import date, datetime, timezone
from unittest import TestCase

from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.models.bi_fault import BiFault, BiSyncRun
from app.services.bi_sync import BiSyncError, sync_rows, window_from_body

T1 = datetime(2026, 12, 10, 9, 0, tzinfo=timezone.utc)
T2 = datetime(2026, 12, 10, 9, 15, tzinfo=timezone.utc)
WINDOW = (date(2026, 12, 4), date(2026, 12, 10))


def naive(value):
    return value.replace(tzinfo=None)


def raw_row(code="EAM001", **over):
    row = {
        "is_failure_code": "0",
        "failure_name": "General Category-General-System-Parameter",
        "fault_date": "2026-12-09 10:00:00",
        "TryO9LdLroC9LjTX": "Tobe Accepted",
        "sys_code": "TAC20606",
        "GNTYTD7nSlk0AXF0": "DM4",
        "rpt_user": "NURUL FAJ(I0008889)",
        "fault_code": code,
        "device_code": "N0070013-1",
        "device_name": "automatic lock screw machine",
        "fault_describe": "nonjol",
        "exe_user": None,
        "ques_name": "Baut nonjol",
        "reason_name": None,
        "solution_name": None,
        "pending_memo": None,
        "workshop": "06车间",
        "sum(accept_time)": 0.0,
        "sum(fault_time)": 0.0,
    }
    row.update(over)
    return row


class BiSyncTests(TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        BiFault.__table__.create(self.engine)
        BiSyncRun.__table__.create(self.engine)
        self.db = Session(self.engine, expire_on_commit=False)

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def faults(self):
        return {row.fault_code: row for row in self.db.scalars(select(BiFault))}

    def runs(self):
        return list(self.db.scalars(select(BiSyncRun).order_by(BiSyncRun.id)))

    def test_inserts_new_rows_with_mapped_columns(self):
        result = sync_rows(self.db, [raw_row("EAM001"), raw_row("EAM002")], total_count=2, now=T1)
        self.assertEqual((result.fetched, result.inserted, result.updated), (2, 2, 0))
        row = self.faults()["EAM001"]
        self.assertEqual(row.dt_status, "Tobe Accepted")
        self.assertEqual(row.dm_area, "DM4")
        self.assertEqual(row.workshop, "06车间")
        self.assertEqual(row.fault_date, datetime(2026, 12, 9, 10, 0, 0))
        self.assertEqual(row.fault_time, 0.0)
        self.assertIsNone(row.exe_user)
        self.assertEqual(row.raw["TryO9LdLroC9LjTX"], "Tobe Accepted")
        self.assertEqual(self.runs()[0].status, "success")

    def test_repeat_sync_without_changes_only_touches_last_seen(self):
        sync_rows(self.db, [raw_row("EAM001")], total_count=1, now=T1)
        result = sync_rows(self.db, [raw_row("EAM001")], total_count=1, now=T2)
        self.assertEqual((result.inserted, result.updated), (0, 0))
        row = self.faults()["EAM001"]
        self.assertEqual(len(self.faults()), 1)
        self.assertEqual(naive(row.last_seen_at), naive(T2))
        self.assertEqual(naive(row.data_changed_at), naive(T1))

    def test_changed_row_is_updated(self):
        sync_rows(self.db, [raw_row("EAM001")], total_count=1, now=T1)
        changed = raw_row("EAM001", TryO9LdLroC9LjTX="Verified", exe_user="SATRIA SETIAWAN(I0008070)", **{"sum(fault_time)": 11.0})
        result = sync_rows(self.db, [changed], total_count=1, now=T2)
        self.assertEqual((result.inserted, result.updated), (0, 1))
        row = self.faults()["EAM001"]
        self.assertEqual(row.dt_status, "Verified")
        self.assertEqual(row.exe_user, "SATRIA SETIAWAN(I0008070)")
        self.assertEqual(row.fault_time, 11.0)
        self.assertEqual(naive(row.data_changed_at), naive(T2))

    def test_missing_row_is_marked_only_inside_window(self):
        sync_rows(
            self.db,
            [
                raw_row("IN_WINDOW_KEPT", fault_date="2026-12-09 10:00:00"),
                raw_row("IN_WINDOW_GONE", fault_date="2026-12-05 10:00:00"),
                raw_row("OUTSIDE_WINDOW", fault_date="2026-11-01 10:00:00"),
            ],
            total_count=3,
            now=T1,
        )
        result = sync_rows(self.db, [raw_row("IN_WINDOW_KEPT", fault_date="2026-12-09 10:00:00")], total_count=1, window_start=WINDOW[0], window_end=WINDOW[1], now=T2)
        faults = self.faults()
        self.assertEqual(result.marked_missing, 1)
        self.assertIsNotNone(faults["IN_WINDOW_GONE"].source_missing_at)
        self.assertIsNone(faults["IN_WINDOW_KEPT"].source_missing_at)
        self.assertIsNone(faults["OUTSIDE_WINDOW"].source_missing_at)

    def test_window_end_day_is_inclusive(self):
        sync_rows(self.db, [raw_row("LATE", fault_date="2026-12-10 23:30:00"), raw_row("OTHER", fault_date="2026-12-09 10:00:00")], total_count=2, now=T1)
        sync_rows(self.db, [raw_row("OTHER", fault_date="2026-12-09 10:00:00")], total_count=1, window_start=WINDOW[0], window_end=WINDOW[1], now=T2)
        self.assertIsNotNone(self.faults()["LATE"].source_missing_at)

    def test_reappearing_row_is_restored(self):
        sync_rows(self.db, [raw_row("A"), raw_row("B")], total_count=2, now=T1)
        sync_rows(self.db, [raw_row("A")], total_count=1, window_start=WINDOW[0], window_end=WINDOW[1], now=T2)
        self.assertIsNotNone(self.faults()["B"].source_missing_at)
        result = sync_rows(self.db, [raw_row("A"), raw_row("B")], total_count=2, window_start=WINDOW[0], window_end=WINDOW[1], now=T2)
        self.assertEqual(result.restored, 1)
        self.assertIsNone(self.faults()["B"].source_missing_at)

    def test_empty_result_marks_nothing(self):
        sync_rows(self.db, [raw_row("A")], total_count=1, now=T1)
        result = sync_rows(self.db, [], total_count=0, window_start=WINDOW[0], window_end=WINDOW[1], now=T2)
        self.assertEqual(result.marked_missing, 0)
        self.assertIsNone(self.faults()["A"].source_missing_at)

    def test_count_mismatch_is_rejected_and_nothing_is_written(self):
        with self.assertRaises(BiSyncError):
            sync_rows(self.db, [raw_row("A"), raw_row("B")], total_count=3, now=T1)
        self.assertEqual(len(self.faults()), 0)
        runs = self.runs()
        self.assertEqual(len(runs), 1)
        self.assertEqual(runs[0].status, "failed")
        self.assertIn("totalCount", runs[0].error)

    def test_duplicate_fault_code_is_rejected(self):
        with self.assertRaises(BiSyncError):
            sync_rows(self.db, [raw_row("A"), raw_row("A")], total_count=2, now=T1)
        self.assertEqual(len(self.faults()), 0)
        self.assertEqual(self.runs()[0].status, "failed")

    def test_empty_fault_code_is_rejected(self):
        with self.assertRaises(BiSyncError):
            sync_rows(self.db, [raw_row("  ")], total_count=1, now=T1)
        self.assertEqual(len(self.faults()), 0)

    def test_missing_required_column_is_rejected(self):
        row = raw_row("A")
        del row["GNTYTD7nSlk0AXF0"]
        with self.assertRaises(BiSyncError):
            sync_rows(self.db, [row], total_count=1, now=T1)
        self.assertEqual(len(self.faults()), 0)

    def test_negative_fault_time_is_kept(self):
        sync_rows(self.db, [raw_row("A", **{"sum(fault_time)": -4.0})], total_count=1, now=T1)
        self.assertEqual(self.faults()["A"].fault_time, -4.0)

    def seed_in_window(self, count):
        sync_rows(self.db, [raw_row(f"E{index:03d}", fault_date="2026-12-09 10:00:00") for index in range(count)], total_count=count, now=T1)

    def test_mass_missing_is_rejected_and_nothing_changes(self):
        self.seed_in_window(20)
        keep = [raw_row("E000", fault_date="2026-12-09 10:00:00"), raw_row("NEW", fault_date="2026-12-09 11:00:00")]
        with self.assertRaises(BiSyncError) as ctx:
            sync_rows(self.db, keep, total_count=2, window_start=WINDOW[0], window_end=WINDOW[1], now=T2)
        self.assertIn("Terlalu banyak", str(ctx.exception))
        faults = self.faults()
        self.assertEqual(len(faults), 20)
        self.assertNotIn("NEW", faults)
        self.assertTrue(all(row.source_missing_at is None for row in faults.values()))
        self.assertEqual(self.runs()[-1].status, "failed")

    def test_mass_missing_can_be_accepted_explicitly(self):
        self.seed_in_window(20)
        result = sync_rows(self.db, [raw_row("E000", fault_date="2026-12-09 10:00:00")], total_count=1, window_start=WINDOW[0], window_end=WINDOW[1], now=T2, guard_missing=False)
        self.assertEqual(result.marked_missing, 19)

    def test_small_missing_count_is_not_blocked_by_guard(self):
        self.seed_in_window(12)
        result = sync_rows(self.db, [raw_row(f"E{index:03d}", fault_date="2026-12-09 10:00:00") for index in range(4)], total_count=4, window_start=WINDOW[0], window_end=WINDOW[1], now=T2)
        self.assertEqual(result.marked_missing, 8)

    def test_large_window_with_few_missing_passes_guard(self):
        self.seed_in_window(40)
        result = sync_rows(self.db, [raw_row(f"E{index:03d}", fault_date="2026-12-09 10:00:00") for index in range(28)], total_count=28, window_start=WINDOW[0], window_end=WINDOW[1], now=T2)
        self.assertEqual(result.marked_missing, 12)

    def test_window_from_body_reads_date_filters(self):
        body = {
            "sqlFilterBoList": [
                {"visualType": "string", "operator": "in", "value": ["x"]},
                {"visualType": "date", "operator": ">=", "value": "2026-12-08"},
                {"visualType": "date", "operator": "<=", "value": "2026-12-09"},
            ]
        }
        self.assertEqual(window_from_body(body), (date(2026, 12, 8), date(2026, 12, 9)))
        self.assertEqual(window_from_body({}), (None, None))