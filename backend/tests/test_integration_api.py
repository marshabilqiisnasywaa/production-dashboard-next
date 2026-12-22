from datetime import datetime, timedelta, timezone
from unittest import TestCase
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import JSON, MetaData, create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.api.external.integration import router
from app.core.config import settings
from app.db.session import get_db
from app.models import Board, BoardMember, DmGroup, Employee, LeaderAssignment, Line, User, Workshop

KEY = "test-key-one"
OTHER_KEY = "test-key-two"


class IntegrationApiTests(TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        metadata = MetaData()
        for model in (User, Employee, Workshop, DmGroup, Line, Board, BoardMember, LeaderAssignment):
            table = model.__table__.to_metadata(metadata)
            for index in table.indexes:
                predicate = index.dialect_options["postgresql"].get("where")
                if predicate is not None:
                    index.dialect_options["sqlite"]["where"] = predicate
            if model is Board:
                table.c["values"].type = JSON()
                table.c["values"].server_default = None
        metadata.create_all(self.engine)
        self.db = Session(self.engine, expire_on_commit=False)
        self.seed()

        app = FastAPI()
        app.include_router(router, prefix="/api")
        app.dependency_overrides[get_db] = lambda: self.db
        self.client = TestClient(app)
        keys = patch.object(settings, "integration_api_keys", f"{KEY}, {OTHER_KEY}")
        keys.start()
        self.addCleanup(keys.stop)

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def seed(self):
        now = datetime.now(timezone.utc)
        self.db.add_all([
            User(id=1, username="admin", password_hash="x", role="superadmin"),
            Employee(id=1, employee_no="E1", name="Budi", role="leader", dept="PROD", position="Line Leader",
                     password_hash="secret-hash", work_phone="0812000"),
            Employee(id=2, employee_no="E2", name="Andi", role="member", position="Operator"),
            Employee(id=3, employee_no="E3", name="Citra", role="leader"),
            Employee(id=4, employee_no="E4", name="Dewi", role="member", is_active=False),
            Employee(id=5, employee_no="E5", name="Eko", role="leader"),
            Employee(id=6, employee_no="E6", name="Fajar", role="member"),
            Employee(id=7, employee_no="E7", name="Gita", role="member"),
            Workshop(id=1, name="Workshop 1"),
            Workshop(id=2, name="Workshop 2"),
        ])
        self.db.flush()
        self.db.add(DmGroup(id=1, workshop_id=1, name="DM A"))
        self.db.flush()
        self.db.add_all([
            Line(id=1, workshop_id=1, dm_group_id=1, code="L1", name="Line 1"),
            Line(id=2, workshop_id=2, code="L2", name="Line 2", status="idle"),
        ])
        self.db.flush()
        self.db.add_all([Board(id=1, line_id=1, slug="line-1"), Board(id=2, line_id=2, slug="line-2")])
        self.db.flush()

        def assignment(employee_id, kind, line_id=None, ended=False, line_code=None):
            return LeaderAssignment(
                employee_id=employee_id, kind=kind, dm_group_id=1 if kind == "dm_leader" else None,
                line_id=line_id, line_code_snapshot=line_code, dm_name_snapshot="DM A",
                started_at=now - timedelta(days=10), ended_at=now - timedelta(days=1) if ended else None,
                created_by_user_id=1,
            )

        def member(employee_id, board_id, ended=False):
            return BoardMember(
                employee_id=employee_id, board_id=board_id, started_at=now - timedelta(days=5),
                ended_at=now - timedelta(days=1) if ended else None,
            )

        self.db.add_all([
            assignment(1, "line_leader", line_id=1),
            assignment(3, "line_leader", line_id=2, ended=True),
            assignment(5, "dm_leader"),
            member(1, 1),
            member(2, 1),
            member(4, 1),
            member(6, 2),
            member(7, 1, ended=True),
        ])
        self.db.commit()

    def get(self, path, key=KEY, **params):
        headers = {"X-API-Key": key} if key is not None else {}
        return self.client.get(f"/api/external/v1{path}", headers=headers, params=params)

    def test_missing_or_wrong_key_is_rejected(self):
        self.assertEqual(self.get("/people", key=None).status_code, 401)
        self.assertEqual(self.get("/people", key="wrong").status_code, 401)
        self.assertEqual(self.get("/people", key="").status_code, 401)

    def test_every_configured_key_is_accepted(self):
        self.assertEqual(self.get("/people", key=KEY).status_code, 200)
        self.assertEqual(self.get("/people", key=OTHER_KEY).status_code, 200)

    def test_no_configured_keys_rejects_everything(self):
        with patch.object(settings, "integration_api_keys", ""):
            self.assertEqual(self.get("/people", key="").status_code, 401)
            self.assertEqual(self.get("/people", key="anything").status_code, 401)

    def test_people_lists_only_active_people_with_their_lines(self):
        body = self.get("/people").json()
        self.assertEqual([p["nik"] for p in body], ["E1", "E2", "E5", "E6"])
        budi = body[0]
        self.assertEqual(budi["leaderOf"][0]["lineCode"], "L1")
        self.assertEqual(budi["leaderOf"][0]["dmGroup"], "DM A")
        self.assertEqual(budi["leaderOf"][0]["workshop"], "Workshop 1")
        self.assertEqual([m["lineCode"] for m in budi["memberOf"]], ["L1"])

    def test_dm_leader_has_no_line(self):
        eko = self.get("/people/E5").json()
        self.assertEqual(eko["leaderOf"][0]["kind"], "dm_leader")
        self.assertIsNone(eko["leaderOf"][0]["lineCode"])
        self.assertEqual(eko["leaderOf"][0]["dmGroup"], "DM A")
        self.assertEqual(eko["leaderOf"][0]["workshop"], "Workshop 1")

    def test_active_as_filters_people_but_keeps_their_other_lines(self):
        leaders = self.get("/people", active_as="leader").json()
        self.assertEqual([p["nik"] for p in leaders], ["E1", "E5"])
        self.assertEqual(len(leaders[0]["memberOf"]), 1)
        members = self.get("/people", active_as="member").json()
        self.assertEqual([p["nik"] for p in members], ["E1", "E2", "E6"])
        self.assertEqual(self.get("/people", active_as="boss").status_code, 422)

    def test_line_and_workshop_filters(self):
        on_line_two = self.get("/people", line_code="l2").json()
        self.assertEqual([p["nik"] for p in on_line_two], ["E6"])
        in_workshop_one = self.get("/people", workshop_id=1).json()
        self.assertEqual([p["nik"] for p in in_workshop_one], ["E1", "E2", "E5"])

    def test_person_lookup(self):
        andi = self.get("/people/E2").json()
        self.assertEqual(andi["name"], "Andi")
        self.assertEqual(andi["leaderOf"], [])
        self.assertEqual(andi["memberOf"][0]["lineCode"], "L1")
        citra = self.get("/people/E3").json()
        self.assertEqual((citra["leaderOf"], citra["memberOf"]), ([], []))
        self.assertEqual(self.get("/people/E4").status_code, 404)
        self.assertEqual(self.get("/people/NOPE").status_code, 404)

    def test_line_shows_leader_and_active_members(self):
        line = self.get("/lines/L1").json()
        self.assertEqual(line["leader"]["nik"], "E1")
        self.assertEqual([m["nik"] for m in line["members"]], ["E1", "E2"])
        self.assertEqual(line["workshop"], "Workshop 1")
        line_two = self.get("/lines/L2").json()
        self.assertIsNone(line_two["leader"])
        self.assertEqual(line_two["status"], "idle")
        self.assertEqual(self.get("/lines/NOPE").status_code, 404)

    def test_lines_list_and_workshop_filter(self):
        self.assertEqual([l["lineCode"] for l in self.get("/lines").json()], ["L1", "L2"])
        self.assertEqual([l["lineCode"] for l in self.get("/lines", workshop_id=2).json()], ["L2"])

    def test_private_fields_are_never_sent(self):
        for path in ("/people", "/people/E1", "/lines", "/lines/L1"):
            text = self.get(path).text
            for secret in ("secret-hash", "0812000", "passwordHash", "password_hash", "workPhone"):
                self.assertNotIn(secret, text, path)
