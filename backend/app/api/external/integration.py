import secrets
from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Security, status
from fastapi.security import APIKeyHeader
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import get_db
from app.models import Board, BoardMember, DmGroup, Employee, LeaderAssignment, Line, Workshop
from app.schemas import CamelModel

api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)


def require_api_key(api_key: str | None = Security(api_key_header)) -> None:
    given = (api_key or "").encode()
    if not given or not any(secrets.compare_digest(given, key.encode()) for key in settings.integration_key_list):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "API key tidak valid.")


router = APIRouter(prefix="/external/v1", tags=["external"], dependencies=[Depends(require_api_key)])


class LeaderOfOut(CamelModel):
    kind: str
    line_code: str | None
    line_name: str | None
    workshop: str | None
    dm_group: str | None
    since: datetime


class MemberOfOut(CamelModel):
    line_code: str
    line_name: str
    workshop: str
    dm_group: str | None
    is_substitute: bool
    since: datetime


class PersonOut(CamelModel):
    nik: str
    name: str
    role: str
    dept: str | None
    position: str | None
    leader_of: list[LeaderOfOut]
    member_of: list[MemberOfOut]


class LinePersonOut(CamelModel):
    nik: str
    name: str
    position: str | None
    since: datetime


class LineMemberOut(LinePersonOut):
    is_substitute: bool


class LineOut(CamelModel):
    line_code: str
    line_name: str
    status: str
    workshop: str
    dm_group: str | None
    leader: LinePersonOut | None
    members: list[LineMemberOut]


def line_filters(line_code: str | None, workshop_id: int | None) -> list:
    found = []
    if line_code and line_code.strip():
        found.append(func.upper(Line.code) == line_code.strip().upper())
    if workshop_id is not None:
        found.append(Workshop.id == workshop_id)
    return found


def leader_rows(db: Session, *conditions) -> list:
    return db.execute(
        select(LeaderAssignment, Employee, Line, DmGroup, Workshop)
        .join(Employee, Employee.id == LeaderAssignment.employee_id)
        .outerjoin(Line, Line.id == LeaderAssignment.line_id)
        .outerjoin(DmGroup, DmGroup.id == func.coalesce(Line.dm_group_id, LeaderAssignment.dm_group_id))
        .outerjoin(Workshop, Workshop.id == func.coalesce(Line.workshop_id, DmGroup.workshop_id))
        .where(LeaderAssignment.ended_at.is_(None), Employee.is_active.is_(True), *conditions)
        .order_by(LeaderAssignment.kind.desc(), Line.code, LeaderAssignment.started_at)
    ).all()


def member_rows(db: Session, *conditions) -> list:
    return db.execute(
        select(BoardMember, Employee, Line, DmGroup, Workshop)
        .join(Employee, Employee.id == BoardMember.employee_id)
        .join(Board, Board.id == BoardMember.board_id)
        .join(Line, Line.id == Board.line_id)
        .join(Workshop, Workshop.id == Line.workshop_id)
        .outerjoin(DmGroup, DmGroup.id == Line.dm_group_id)
        .where(BoardMember.ended_at.is_(None), Employee.is_active.is_(True), *conditions)
        .order_by(Line.code, BoardMember.sort_order, BoardMember.id)
    ).all()


def new_person(employee: Employee) -> PersonOut:
    return PersonOut(
        nik=employee.employee_no,
        name=employee.name,
        role=employee.role,
        dept=employee.dept,
        position=employee.position,
        leader_of=[],
        member_of=[],
    )


def build_people(leaders: list, members: list) -> dict[int, PersonOut]:
    people: dict[int, PersonOut] = {}
    for assignment, employee, line, group, workshop in leaders:
        person = people.setdefault(employee.id, new_person(employee))
        person.leader_of.append(LeaderOfOut(
            kind=assignment.kind,
            line_code=line.code if line is not None else assignment.line_code_snapshot,
            line_name=line.name if line is not None else None,
            workshop=workshop.name if workshop is not None else None,
            dm_group=group.name if group is not None else assignment.dm_name_snapshot,
            since=assignment.started_at,
        ))
    for member, employee, line, group, workshop in members:
        person = people.setdefault(employee.id, new_person(employee))
        person.member_of.append(MemberOfOut(
            line_code=line.code,
            line_name=line.name,
            workshop=workshop.name,
            dm_group=group.name if group is not None else None,
            is_substitute=member.is_substitute,
            since=member.started_at,
        ))
    return people


def build_lines(db: Session, *conditions) -> list[LineOut]:
    found = db.execute(
        select(Line, Workshop, DmGroup)
        .join(Workshop, Workshop.id == Line.workshop_id)
        .outerjoin(DmGroup, DmGroup.id == Line.dm_group_id)
        .where(*conditions)
        .order_by(Line.code)
    ).all()
    lines = {
        line.id: LineOut(
            line_code=line.code,
            line_name=line.name,
            status=line.status,
            workshop=workshop.name,
            dm_group=group.name if group is not None else None,
            leader=None,
            members=[],
        )
        for line, workshop, group in found
    }
    for assignment, employee, line, _, _ in leader_rows(db, LeaderAssignment.kind == "line_leader", *conditions):
        if line is not None and line.id in lines:
            lines[line.id].leader = LinePersonOut(
                nik=employee.employee_no, name=employee.name, position=employee.position, since=assignment.started_at,
            )
    for member, employee, line, _, _ in member_rows(db, *conditions):
        if line.id in lines:
            lines[line.id].members.append(LineMemberOut(
                nik=employee.employee_no,
                name=employee.name,
                position=employee.position,
                is_substitute=member.is_substitute,
                since=member.started_at,
            ))
    return list(lines.values())


@router.get("/people", response_model=list[PersonOut])
def list_people(
    active_as: Literal["leader", "member"] | None = None,
    line_code: str | None = None,
    workshop_id: int | None = None,
    db: Session = Depends(get_db),
) -> list[PersonOut]:
    conditions = line_filters(line_code, workshop_id)
    people = build_people(leader_rows(db, *conditions), member_rows(db, *conditions)).values()
    if active_as == "leader":
        people = [person for person in people if person.leader_of]
    elif active_as == "member":
        people = [person for person in people if person.member_of]
    return sorted(people, key=lambda person: person.nik)


@router.get("/people/{nik}", response_model=PersonOut)
def get_person(nik: str, db: Session = Depends(get_db)) -> PersonOut:
    employee = db.scalar(select(Employee).where(Employee.employee_no == nik.strip(), Employee.is_active.is_(True)))
    if employee is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Karyawan tidak ditemukan.")
    mine = Employee.id == employee.id
    people = build_people(leader_rows(db, mine), member_rows(db, mine))
    return people.get(employee.id) or new_person(employee)


@router.get("/lines", response_model=list[LineOut])
def list_lines(workshop_id: int | None = None, db: Session = Depends(get_db)) -> list[LineOut]:
    return build_lines(db, *line_filters(None, workshop_id))


@router.get("/lines/{line_code}", response_model=LineOut)
def get_line(line_code: str, db: Session = Depends(get_db)) -> LineOut:
    lines = build_lines(db, *line_filters(line_code, None))
    if not lines:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Lini tidak ditemukan.")
    return lines[0]
