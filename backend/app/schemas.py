from datetime import date, datetime
from typing import Annotated, Any, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, model_validator
from pydantic.alias_generators import to_camel

from app.core.roles import ROLES

LineStatus = Literal["running", "idle", "stopped"]


def check_role(value: str) -> str:
    if value not in ROLES:
        raise ValueError(f"Role tidak dikenal: {value}")
    return value


EmployeeRole = Annotated[str, AfterValidator(check_role)]



class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)


class LoginIn(CamelModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)


class TokenOut(CamelModel):
    access_token: str
    username: str
    kind: Literal["admin", "employee"] = "admin"
    role: str = "superadmin"
    name: str | None = None
    must_change_password: bool = False
    dept: str | None = None
    home: str | None = None
    scope: str | None = None
    capabilities: list[str] | None = None



class ChangePasswordIn(CamelModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class ResetPasswordIn(CamelModel):
    password: str | None = Field(default=None, min_length=8, max_length=128)


class LineRef(CamelModel):
    id: int
    code: str
    name: str
    model: str | None = None
    status: str = "running"
    workshop_name: str
    slug: str


class MeOut(CamelModel):
    username: str
    role: str
    kind: Literal["admin", "employee"]
    name: str | None
    must_change_password: bool
    line: LineRef | None
    lines: list[LineRef] = []
    dept: str | None = None
    position: str | None = None
    supervisor: str | None = None
    work_phone: str | None = None
    photo_url: str | None = None
    can_impersonate: bool = False
    home: str | None = None
    scope: str | None = None
    capabilities: list[str] | None = None


class WorkshopHod(CamelModel):
    employee_id: int | None = Field(default=None, gt=0)
    name: str = Field(min_length=1, max_length=120)
    position: str = Field(min_length=1, max_length=120)
    work_phone: str | None = Field(default=None, max_length=32)
    photo_url: str | None = Field(default=None, max_length=2800000)

    @model_validator(mode="after")
    def validate_hod(self):
        self.name = self.name.strip()
        self.position = self.position.strip()
        self.work_phone = (self.work_phone or "").strip() or None
        if not self.name or not self.position:
            raise ValueError("Nama dan jabatan HOD wajib diisi.")
        if self.photo_url and not self.photo_url.startswith((
            "/api/photos/", "data:image/jpeg;base64,", "data:image/png;base64,", "data:image/webp;base64,"
        )):
            raise ValueError("Foto HOD harus berupa JPEG, PNG, atau WebP.")
        return self


class WorkshopIn(CamelModel):
    name: str = Field(min_length=1, max_length=120)


class WorkshopOut(CamelModel):
    id: int
    name: str
    line_count: int


class LineBase(CamelModel):
    workshop_id: int
    dm_group_id: int | None = None
    code: str = Field(min_length=1, max_length=32)
    name: str = Field(min_length=1, max_length=120)
    model: str | None = Field(default=None, max_length=64)
    status: LineStatus = "running"
    slogan: str | None = Field(default=None, max_length=255)
    line_label: str | None = Field(default=None, max_length=120)
    line_label_zh: str | None = Field(default=None, max_length=120)
    values: list[str] = Field(default_factory=list, max_length=12)
    team_photo_url: str | None = None
    published: bool = True


class LineIn(LineBase):
    slug: str | None = Field(default=None, max_length=120)


class LineUpdate(CamelModel):
    workshop_id: int | None = None
    dm_group_id: int | None = None
    code: str | None = Field(default=None, min_length=1, max_length=32)
    name: str | None = Field(default=None, min_length=1, max_length=120)
    model: str | None = Field(default=None, max_length=64)
    status: LineStatus | None = None
    slogan: str | None = Field(default=None, max_length=255)
    line_label: str | None = Field(default=None, max_length=120)
    line_label_zh: str | None = Field(default=None, max_length=120)
    values: list[str] | None = Field(default=None, max_length=12)
    team_photo_url: str | None = None
    published: bool | None = None
    slug: str | None = Field(default=None, min_length=1, max_length=120)


class LineOut(CamelModel):
    id: int
    board_id: int
    workshop_id: int
    workshop_name: str
    dm_group_id: int | None = None
    code: str
    name: str
    model: str | None
    status: LineStatus
    slogan: str | None
    line_label: str | None
    line_label_zh: str | None
    values: list[str]
    team_photo_url: str | None
    slug: str
    published: bool
    member_count: int


class EmployeeRef(CamelModel):
    employee_pk: int | None = None
    employee_id: str | None = Field(default=None, min_length=1, max_length=32)
    name: str | None = Field(default=None, min_length=1, max_length=120)

    @model_validator(mode="after")
    def need_employee(self):
        if self.employee_pk is None and not (self.employee_id and self.name):
            raise ValueError("Pilih pengguna atau isi NIK dan nama.")
        return self


class MemberIn(EmployeeRef):
    dept: str | None = Field(default=None, max_length=120)
    supervisor: str | None = Field(default=None, max_length=120)
    work_phone: str | None = Field(default=None, max_length=32)
    photo_url: str | None = None
    position: str | None = Field(default=None, max_length=120)
    sort_order: int = 0
    target_dept: str | None = Field(default=None, max_length=120)


class MemberUpdate(CamelModel):
    employee_id: str | None = Field(default=None, min_length=1, max_length=32)
    name: str | None = Field(default=None, min_length=1, max_length=120)
    dept: str | None = Field(default=None, max_length=120)
    supervisor: str | None = Field(default=None, max_length=120)
    work_phone: str | None = Field(default=None, max_length=32)
    photo_url: str | None = None
    position: str | None = Field(default=None, max_length=120)
    sort_order: int | None = None


class MemberOut(CamelModel):
    id: int
    employee_id: str
    name: str
    dept: str | None
    role: str = "member"
    supervisor: str | None
    work_phone: str | None
    photo_url: str | None
    position: str | None
    sort_order: int
    is_substitute: bool = False
    replaces_name: str | None = None


class EmployeeIn(CamelModel):
    employee_id: str = Field(min_length=1, max_length=32)
    name: str = Field(min_length=1, max_length=120)
    role: EmployeeRole = "member"
    dept: str | None = Field(default=None, max_length=120)
    position: str | None = Field(default=None, max_length=120)
    supervisor_id: int | None = None
    work_phone: str | None = Field(default=None, max_length=32)
    photo_url: str | None = None


class EmployeeUpdate(CamelModel):
    employee_id: str | None = Field(default=None, min_length=1, max_length=32)
    name: str | None = Field(default=None, min_length=1, max_length=120)
    role: EmployeeRole | None = None
    dept: str | None = Field(default=None, max_length=120)
    position: str | None = Field(default=None, max_length=120)
    supervisor_id: int | None = None
    work_phone: str | None = Field(default=None, max_length=32)
    photo_url: str | None = None
    is_active: bool | None = None

class RoleOptionOut(CamelModel):
    value: str
    label: str

class EmployeeOut(CamelModel):
    id: int
    employee_id: str
    name: str
    role: EmployeeRole
    dept: str | None
    position: str | None
    supervisor: str | None
    supervisor_id: int | None
    work_phone: str | None
    photo_url: str | None
    is_active: bool
    must_change_password: bool
    line_label: str | None
    line_labels: list[str] = []
    face_enrolled: bool = False
    face_message: str | None = None


class MpvIn(EmployeeRef):
    dept: str | None = Field(default=None, max_length=120)
    supervisor: str | None = Field(default=None, max_length=120)
    work_phone: str | None = Field(default=None, max_length=32)
    photo_url: str | None = None
    position: str | None = Field(default=None, max_length=120)


class MpvOut(CamelModel):
    id: int
    period: str
    employee_id: str
    name: str
    dept: str | None
    supervisor: str | None
    work_phone: str | None
    photo_url: str | None
    position: str | None


class PublicBoardOut(CamelModel):
    slug: str
    line_code: str
    line_name: str
    model: str | None
    status: LineStatus
    slogan: str | None
    line_label: str | None
    line_label_zh: str | None
    workshop_label: str
    values: list[str]
    team_photo_url: str | None
    members: list[MemberOut]
    mpv: MpvOut | None


class PublicBoardListItem(CamelModel):
    slug: str
    workshop_id: int
    line_code: str
    line_name: str
    workshop_name: str
    status: LineStatus


# --- Papercard Schemas ---

class PapercardTemplateIn(CamelModel):
    workshop_id: int
    line_id: int
    department: str = Field(min_length=1, max_length=32)
    name: str = Field(min_length=1, max_length=120)
    version: str = Field(default="v1.0", max_length=16)
    window_start: str = Field(default="07:30", max_length=8)
    window_end: str = Field(default="08:15", max_length=8)
    template_data: dict[str, Any] = Field(default_factory=dict)

class PapercardBulkApplyIn(CamelModel):
    target_line_ids: list[int]
    department: str = Field(min_length=1, max_length=32)
    name: str = Field(min_length=1, max_length=120)
    version: str = Field(default="v1.0", max_length=16)
    window_start: str = Field(default="07:30", max_length=8)
    window_end: str = Field(default="08:15", max_length=8)
    template_data: dict[str, Any] = Field(default_factory=dict)


class PapercardTemplateOut(CamelModel):
    id: int
    workshop_id: int
    line_id: int
    department: str
    name: str
    version: str
    window_start: str
    window_end: str
    template_data: dict[str, Any]
    created_at: datetime
    updated_at: datetime


class PapercardSubmissionIn(CamelModel):
    line_id: int
    department: str
    date: date
    shift: str = "Shift 1"
    answers: list[dict[str, Any]] = Field(default_factory=list)
    abnormal_notes: str | None = None
    recipient_supervisor_id: int | None = Field(default=None, gt=0)


class PapercardSubmissionOut(CamelModel):
    id: int
    template_id: int | None
    line_id: int
    employee_id: int
    employee_name: str | None = None
    employee_no: str | None = None
    recipient_supervisor_id: int | None = None
    recipient_supervisor_name: str | None = None
    replaced_employee_id: int | None = None
    replaced_employee_name: str | None = None
    is_substitute: bool = False
    department: str
    date: date
    shift: str
    answers: list[dict[str, Any]]
    abnormal_notes: str | None
    status: str
    submitted_at: datetime
    approval_status: str
    approved_by_id: int | None
    approved_by_name: str | None = None
    approved_at: datetime | None
    supervisor_notes: str | None
    created_at: datetime


class SupervisorApproveIn(CamelModel):
    approval_status: Literal["approved", "rejected"] = "approved"
    supervisor_notes: str | None = None


# -----------------------------------------------------------------------------
# DM Meeting Sessions, Attendances, Summaries, Post-Meetings
# -----------------------------------------------------------------------------

class MeetingAttendanceIn(CamelModel):
    employee_id: int
    status: Literal["present", "absent", "permit", "sick"] = "present"
    verification_method: str = "face_id_dummy"
    face_confidence: float | None = 0.98
    notes: str | None = None


class MeetingAttendanceOut(CamelModel):
    id: int
    session_id: int
    employee_id: int
    employee_name: str | None = None
    employee_no: str | None = None
    department: str | None = None
    position: str | None = None
    status: str
    verification_method: str
    face_confidence: float | None
    attended_at: datetime
    notes: str | None
    employee_line: str | None = None
    absence_reason: str | None = None
    absence_note: str | None = None
    is_guest: bool = False
    workshop_names: list[str] = Field(default_factory=list)
    participant_label: str | None = None
    representative_mode: Literal["user", "manual"] | None = None
    representative_name: str | None = None
    representative_employee_no: str | None = None



class GuestCandidateOut(CamelModel):
    token: str
    employee_no: str
    name: str
    dept: str | None = None
    position: str | None = None
    photo_url: str | None = None


class FaceScanOut(CamelModel):
    recognized: bool
    already_present: bool = False
    message: str | None = None
    attendance: MeetingAttendanceOut | None = None
    guest_candidate: GuestCandidateOut | None = None

class FaceChallengeOut(CamelModel):
    required: bool
    token: str | None = None
    direction: Literal["left", "right"] | None = None
    expires_in: int = 0




class SummaryPicIn(CamelModel):
    name: str = Field(min_length=1, max_length=120)
    employee_id: int | None = Field(default=None, gt=0)
    employee_no: str | None = Field(default=None, max_length=32)
    manual: bool = False


class SummaryPicOut(CamelModel):
    employee_id: int | None = None
    name: str


class MeetingSummaryIn(CamelModel):
    problem: str
    problem_categories: list[str] | None = None
    category_codes: list[Annotated[str, Field(max_length=24)]] | None = Field(default=None, max_length=3)
    occurred_at: str | None = Field(default=None, max_length=32)
    responded_at: str | None = Field(default=None, max_length=32)
    pic_name: str = Field(min_length=1, max_length=120)
    pic_id: int | None = None
    pic_employee_no: str | None = None
    due_date: str | None = None
    line_code: str | None = Field(default=None, max_length=32)
    custom_line: bool = False
    line_codes: list[Annotated[str, Field(min_length=1, max_length=32)]] | None = None
    custom_line_codes: list[str] = Field(default_factory=list)
    pics: list[SummaryPicIn] | None = None
    cause: str | None = Field(default=None, max_length=2000)
    solution: str | None = Field(default=None, max_length=2000)
    status: Literal["open", "in_progress", "resolved"] | None = None
    resolved_at: str | None = Field(default=None, max_length=32)

    @model_validator(mode="after")
    def validate_custom_line(self):
        if self.cause is not None:
            self.cause = self.cause.strip() or None
        if self.solution is not None:
            self.solution = self.solution.strip() or None
        if self.status == "resolved" and not self.solution:
            raise ValueError("Solusi wajib diisi sebelum menandai masalah selesai.")
        if self.line_code is not None:
            self.line_code = self.line_code.strip() or None
        if self.custom_line and self.line_code is None:
            raise ValueError("Nama line khusus wajib diisi.")
        if self.line_codes is not None:
            self.line_codes = list(dict.fromkeys(code.strip() for code in self.line_codes))
            if not self.line_codes or any(not code for code in self.line_codes):
                raise ValueError("Pilih minimal satu line.")
        if self.pics is not None and not self.pics:
            raise ValueError("Pilih minimal satu PIC.")
        return self


class MeetingSummaryOut(CamelModel):
    line_codes: list[str] = Field(default_factory=list)
    pics: list[SummaryPicOut] = Field(default_factory=list)
    id: int
    session_id: int
    line_id: int
    problem: str
    problem_categories: list[str] | None = None
    category_codes: list[str] | None = None
    occurred_at: str | None = None
    responded_at: str | None = None
    cause: str | None = None
    resolved_at: datetime | None = None
    duration_minutes: int | None = None
    solution: str | None = None
    pic_name: str
    pic_id: int | None
    due_date: str | None
    line_code: str | None = None
    status: str
    created_at: datetime

ProblemStatus = Literal["open", "in_progress", "resolved"]

class myProblemOut(CamelModel):
    can_edit: bool = False
    line_codes: list[str] = Field(default_factory=list)
    pics: list[SummaryPicOut] = Field(default_factory=list)
    id : int
    session_id : int | None = None
    line_id : int | None = None
    line_code : str | None = None
    date : date
    session_label : str | None = None
    problem : str
    problem_categories : list[str] | None = None
    category_codes: list[str] | None = None
    occurred_at: str | None = None
    responded_at: str | None = None
    cause: str | None = None
    resolved_at: datetime | None = None
    duration_minutes: int | None = None
    solution : str | None = None
    pic_name : str
    pic_id : int | None
    pic_dept : str | None = None
    due_date : str | None
    status : str

class problemStatusIn(CamelModel):
    status : ProblemStatus
    resolved_at: str | None = Field(default=None, max_length=32)
    cause: str | None = Field(default=None, max_length=2000)
    solution: str | None = Field(default=None, max_length=2000)

class ProblemSolutionIn(CamelModel):
    solution: str | None = None

class EmployeePhotoOut(CamelModel):
    photo_url: str | None = None


class PresensiCloseIn(CamelModel):
    absent_employee_nos: list[str] = Field(default_factory=list)


class MeetingRepresentativeOut(CamelModel):
    employee_no: str
    name: str


class MeetingPicOut(MeetingRepresentativeOut):
    id: int


class MeetingSummaryOptionsOut(CamelModel):
    lines: list[str]
    users: list[MeetingPicOut]


class AbsenceNoteIn(CamelModel):
    employee_no: str
    reason: Literal["none", "represented", "permit", "sick"] = "none"
    note: str | None = Field(default=None, max_length=200)
    representative_mode: Literal["user", "manual"] = "user"
    representative_name: str | None = Field(default=None, max_length=120)
    representative_employee_no: str | None = Field(default=None, max_length=32)

    @model_validator(mode="after")
    def validate_manual_representative(self):
        if self.reason == "represented" and self.representative_mode == "manual":
            self.representative_name = (self.representative_name or "").strip()
            self.representative_employee_no = (self.representative_employee_no or "").strip()
            if not self.representative_name or not self.representative_employee_no:
                raise ValueError("Nama dan NIK wakil wajib diisi.")
            if any(char.isspace() or char in "()" for char in self.representative_employee_no):
                raise ValueError("NIK wakil tidak boleh mengandung spasi atau tanda kurung.")
        return self


class AbsenceNotesIn(CamelModel):
    items: list[AbsenceNoteIn] = Field(default_factory=list)

class RecapSessionOut(CamelModel):
    id: int
    line_id: int
    line_code: str
    session_number: int
    label: str | None = None
    scheduled_time: str
    status: str
    started_at: datetime | None = None
    ended_at: datetime | None = None
    duration_seconds: int = 0
    team_size: int


class RecapRowOut(CamelModel):
    session_id: int
    line_id: int
    line_code: str
    session_number: int
    employee_no: str
    name: str
    dept: str | None = None
    position: str | None = None
    status: str
    absence_reason: str | None = None
    absence_note: str | None = None
    attended_at: datetime
    is_guest: bool
    home_line: str | None = None


class AttendanceRecapOut(CamelModel):
    date: date
    sessions: list[RecapSessionOut]
    rows: list[RecapRowOut]

class WorkshopRecapParticipantOut(CamelModel):
    employee_no: str
    name: str
    position: str | None = None
    dept: str | None = None
    is_core: bool = True


class WorkshopRecapAttendanceOut(CamelModel):
    employee_id: int
    employee_no: str | None = None
    employee_name: str | None = None
    position: str | None = None
    department: str | None = None
    status: str
    attended_at: datetime
    is_guest: bool = False
    workshop_names: list[str] = Field(default_factory=list)
    participant_label: str | None = None
    absence_reason: str | None = None
    absence_note: str | None = None


class WorkshopRecapSessionOut(CamelModel):
    id: int
    date: date
    scheduled_time: str
    status: str
    started_at: datetime | None = None
    ended_at: datetime | None = None
    duration_seconds: int = 0
    participants: list[WorkshopRecapParticipantOut]
    attendances: list[WorkshopRecapAttendanceOut]


class PublicAttendanceRecapOut(AttendanceRecapOut):
    workshop_sessions: list[WorkshopRecapSessionOut]

class MeetingSessionStartIn(CamelModel):
    line_id: int
    date: date
    shift: str = "Shift 1"
    session_number: int  # 1, 2, or 3
    attendances: list[MeetingAttendanceIn] = Field(default_factory=list)


class MeetingPrepareIn(CamelModel):
    scope: Literal["line", "dm"] = "line"


class MeetingParticipantOut(CamelModel):
    employee_id: int
    employee_no: str
    name: str
    dept: str | None = None
    position: str | None = None
    line_ids: list[int]
    line_codes: list[str]
    photo_url: str | None = None
    is_core: bool = True


class MeetingScheduleItemIn(CamelModel):
    label: str = Field(min_length=1, max_length=60)
    time: str = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    days: list[int] = Field(default_factory=lambda: [1, 2, 3, 4, 5, 6, 7])
    is_active: bool = True

    @model_validator(mode="after")
    def check_days(self):
        if not self.days or any(d < 1 or d > 7 for d in self.days):
            raise ValueError("Hari harus berupa angka 1 (Senin) sampai 7 (Minggu).")
        return self


class MeetingScheduleItemOut(CamelModel):
    id: int | None = None
    label: str
    time: str
    days: list[int]
    is_active: bool


class MeetingScheduleOut(CamelModel):
    line_id: int
    is_default: bool
    items: list[MeetingScheduleItemOut]


class MeetingScheduleSaveIn(CamelModel):
    items: list[MeetingScheduleItemIn] = Field(max_length=12)


class MeetingScheduleApplyIn(CamelModel):
    line_ids: list[int] = Field(min_length=1)
    items: list[MeetingScheduleItemIn] = Field(max_length=12)


class MeetingSessionEndIn(CamelModel):
    summaries: list[MeetingSummaryIn] = Field(default_factory=list)


class MeetingSessionOut(CamelModel):
    id: int
    line_id: int
    leader_id: int | None
    leader_name: str | None = None
    leader_employee_no: str | None = None
    date: date
    shift: str
    session_type: str
    session_number: int
    label: str | None = None
    scheduled_time: str
    status: str
    started_at: datetime | None
    ended_at: datetime | None
    duration_seconds: int
    meeting_scope: Literal["line", "dm"] = "line"
    source_session_id: int | None = None
    dm_group_name: str | None = None
    meeting_line_codes: list[str] = Field(default_factory=list)
    roster_prepared: bool = False
    participants: list[MeetingParticipantOut] = Field(default_factory=list)
    attendances: list[MeetingAttendanceOut] = Field(default_factory=list)
    summaries: list[MeetingSummaryOut] = Field(default_factory=list)


class PostMeetingIn(CamelModel):
    line_id: int
    date: date
    shift: str = "Shift 1"
    root_cause: str
    pdca_plan: str
    pdca_do: str
    pdca_check: str
    pdca_act: str
    follow_up_update: str | None = None


class PostMeetingOut(CamelModel):
    id: int
    line_id: int
    leader_id: int | None
    leader_name: str | None = None
    date: date
    shift: str
    root_cause: str
    pdca_plan: str
    pdca_do: str
    pdca_check: str
    pdca_act: str
    follow_up_update: str | None
    status: str
    created_at: datetime
    updated_at: datetime


class NotificationSettingIn(CamelModel):
    papercard_reminder_minutes: int = Field(default=15, ge=1, le=180)
    papercard_enabled: bool = True
    meeting_reminder_minutes: int = Field(default=15, ge=1, le=180)
    meeting_enabled: bool = True


class NotificationSettingOut(CamelModel):
    line_id: int
    papercard_reminder_minutes: int = 15
    papercard_enabled: bool = True
    meeting_reminder_minutes: int = 15
    meeting_enabled: bool = True
    updated_at: datetime | None = None


class DmGroupIn(CamelModel):
    workshop_id: int
    name: str
    description: str = ""


class DmGroupUpdateIn(CamelModel):
    name: str
    description: str = ""


class DmGroupOut(CamelModel):
    id: int
    workshop_id: int
    name: str
    description: str = ""
    leader_name: str | None = None
    line_ids: list[int] = []
    line_codes: list[str] = Field(default_factory=list)


class DmGroupLineAssignIn(CamelModel):
    group_id: int | None = None


# kpi papercard
class PapercardKpiCheckOut(CamelModel):
    department: str
    submitted: bool
    on_time: bool
    has_finding: bool
    registered: bool
    closed: bool


class PapercardKpiDayOut(CamelModel):
    date: date
    final: bool
    on_time: float
    registered: float
    closed: float
    total: float
    checks: list[PapercardKpiCheckOut]
    source: Literal["live", "excel"] = "live"
    leader_name: str | None = None
    historical_statuses: list[dict[str, Any]] = Field(default_factory=list)


class PapercardKpiAverageOut(CamelModel):
    days: int
    on_time: float
    registered: float
    closed: float
    total: float


class PapercardKpiOut(CamelModel):
    max_on_time: int
    max_registered: int
    max_closed: int
    max_total: int
    days: list[PapercardKpiDayOut]
    average: PapercardKpiAverageOut | None



class ScorecardLeaderOut(CamelModel):
    line_id: int
    line_code: str
    line_name: str
    model: str | None
    workshop_id: int
    workshop_name: str
    dm_group_id: int | None
    dm_name: str | None
    leader_id: int
    leader_name: str
    leader_photo_url: str | None
    historical: bool = False
    line_status: str | None = None
    has_activity: bool = True


class StandupKpiMeetingOut(CamelModel):
    number: int
    held: bool
    required: int
    present: int
    complete: bool


class StandupKpiDayOut(CamelModel):
    date: date
    final: bool
    attendance: float | None
    content: float | None
    close_loop: float | None
    total: float | None
    problems: int | None
    problems_closed: int | None
    meetings: list[StandupKpiMeetingOut]
    source: Literal["live", "excel"] = "live"
    leader_name: str | None = None
    historical_statuses: list[dict[str, Any]] = Field(default_factory=list)
    score_note: str | None = None
    source_scores: list[float] = Field(default_factory=list)


class StandupKpiAverageOut(CamelModel):
    days: int
    attendance: float
    content: float
    close_loop: float
    total: float


class StandupKpiOut(CamelModel):
    max_attendance: int
    max_content: int
    max_close_loop: int
    max_total: int
    days: list[StandupKpiDayOut]
    average: StandupKpiAverageOut | None


class SqdipCellIn(CamelModel):
    actual: float | None = None
    points: Literal[0, 6]


class SqdipRowIn(CamelModel):
    date: date
    line: str = Field(min_length=1, max_length=32)
    leader: str = Field(min_length=1, max_length=120)
    cells: list[SqdipCellIn] = Field(min_length=5, max_length=5)


class SqdipImportIn(CamelModel):
    file_name: str | None = Field(default=None, max_length=255)
    rows: list[SqdipRowIn] = Field(min_length=1, max_length=5000)


class SqdipImportOut(CamelModel):
    added: int
    updated: int


class SqdipCellOut(CamelModel):
    actual: float | None
    points: int


class SqdipRowOut(CamelModel):
    date: date
    line: str
    leader: str
    cells: list[SqdipCellOut]


class SqdipListOut(CamelModel):
    file_name: str | None
    uploaded_at: datetime | None
    rows: list[SqdipRowOut]


class SqdipKpiDayOut(CamelModel):
    date: date
    leader: str
    final: bool
    safety: int
    quality: int
    delivery: int
    inventory: int
    productivity: int
    total: int
    actuals: list[float | None]


class SqdipKpiAverageOut(CamelModel):
    days: int
    safety: float
    quality: float
    delivery: float
    inventory: float
    productivity: float
    total: float


class SqdipKpiOut(CamelModel):
    max_per_dimension: int
    max_total: int
    days: list[SqdipKpiDayOut]
    average: SqdipKpiAverageOut | None


class ScorecardEntryOut(CamelModel):
    scope: Literal["leader", "dm"] = "leader"
    key: str
    info: ScorecardLeaderOut
    papercard: list[PapercardKpiDayOut]
    standup: list[StandupKpiDayOut]
    sqdip: list[SqdipKpiDayOut]
    before: float
    current: float
    after: float
    total: float | None = None
    archive_key: str | None = None
    archive_rank: int | None = None


class ArchivedDmScoreOut(CamelModel):
    dm: str
    workshop_name: str
    leader: str
    before: float
    current: float
    after: float
    total: float
    rank: int | None = None


class ScorecardReportOut(CamelModel):
    entries: list[ScorecardEntryOut]
    details: list[ScorecardEntryOut]
    archived_dm_scores: list[ArchivedDmScoreOut] = Field(default_factory=list)
    archive_month: date | None = None
    archive_file: str | None = None
    averaged_months: list[date] = Field(default_factory=list)


class PublicAbnormalCategoryOut(CamelModel):
    id: int
    level: int
    code: str
    name: str
    parent_id: int | None = None


class PublicPapercardProblemOut(CamelModel):
    date: date
    line_code: str | None = None
    department: str | None = None
    category: str
    title: str
    cause: str | None = None
    solution: str | None = None


class PublicMeetingProblemOut(CamelModel):
    date: date
    session_label: str | None = None
    line_code: str | None = None
    problem: str
    categories: list[str] | None = None
    category_codes: list[str] | None = None
    solution: str | None = None
    pic_names: list[str] = Field(default_factory=list)
    due_date: str | None = None
    status: str = "open"
    occurred_at: str | None = None
    responded_at: str | None = None
    cause: str | None = None
    resolved_at: datetime | None = None
    duration_minutes: int | None = None


class PublicProblemsReportOut(CamelModel):
    papercard: list[PublicPapercardProblemOut] = Field(default_factory=list)
    meeting: list[PublicMeetingProblemOut] = Field(default_factory=list)
    abnormal_categories: list[PublicAbnormalCategoryOut] = Field(default_factory=list)
