from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.bi_faults import BiFaultOut, to_out_list
from app.api.deps import get_current_admin
from app.db.session import get_db
from app.models.bi_fault import BiFault
from app.schemas import CamelModel
from app.services.bi_fault_edits import EditError, apply_edit, reset_edits

router = APIRouter(prefix="/bi-faults", tags=["bi-faults"])


class BiFaultEditIn(CamelModel):
    dm_area: str | None = None
    fault_describe: str | None = None
    ques_name: str | None = None
    solution_name: str | None = None
    pending_memo: str | None = None
    category_codes: list[str] | None = None


def load_fault(db: Session, fault_code: str) -> BiFault:
    row = db.scalar(select(BiFault).where(BiFault.fault_code == fault_code))
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Tiket BI tidak ditemukan.")
    return row


def editor_name(admin: object) -> str | None:
    name = getattr(admin, "name", None) or getattr(admin, "username", None)
    return str(name)[:120] if name else None


@router.patch("/{fault_code}", response_model=BiFaultOut)
def update_fault(
    fault_code: str,
    payload: BiFaultEditIn,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
) -> BiFaultOut:
    row = load_fault(db, fault_code)
    changes = payload.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Tidak ada field yang diubah.")
    try:
        apply_edit(db, row, changes, editor_name(admin))
    except EditError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(error)) from error
    return to_out_list(db, [row])[0]


@router.delete("/{fault_code}/edits", response_model=BiFaultOut)
def reset_fault(fault_code: str, db: Session = Depends(get_db), _admin=Depends(get_current_admin)) -> BiFaultOut:
    row = load_fault(db, fault_code)
    reset_edits(db, fault_code)
    return to_out_list(db, [row])[0]
