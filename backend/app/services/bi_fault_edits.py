from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.abnormal_category import AbnormalCategory
from app.models.bi_fault import BiFault, BiFaultEdit
from app.services.abnormal_categories import category_label, resolve_category_path

TEXT_FIELDS = ("dm_area", "fault_describe", "ques_name", "solution_name", "pending_memo")
MAX_LENGTH = {"dm_area": 32, "fault_describe": 2000, "ques_name": 2000, "solution_name": 2000, "pending_memo": 2000}
CATEGORY_FIELD = "category_codes"


class EditError(ValueError):
    pass


def clean(value: str | None) -> str | None:
    if value is None:
        return None
    trimmed = value.strip()
    return trimmed or None


@dataclass
class Merged:
    values: dict[str, str | None]
    edited: list[str] = field(default_factory=list)
    originals: dict[str, str | None] = field(default_factory=dict)
    changed: list[str] = field(default_factory=list)
    category_codes: list[str] | None = None
    edited_by: str | None = None
    edited_at: datetime | None = None


def merge(row: BiFault, edit: BiFaultEdit | None) -> Merged:
    values = {name: getattr(row, name) for name in TEXT_FIELDS}
    merged = Merged(values=values)
    if edit is None:
        return merged
    for name in edit.edited_fields or []:
        if name not in TEXT_FIELDS:
            continue
        current = clean(getattr(row, name))
        edited = getattr(edit, name)
        values[name] = edited
        merged.edited.append(name)
        merged.originals[name] = current
        baseline = (edit.baseline or {}).get(name)
        if current != baseline and current != edited:
            merged.changed.append(name)
    if edit.category_codes:
        merged.category_codes = list(edit.category_codes)
        merged.edited.append(CATEGORY_FIELD)
    merged.edited_by = edit.edited_by
    merged.edited_at = edit.edited_at
    return merged


def load_edits(db: Session, fault_codes: list[str]) -> dict[str, BiFaultEdit]:
    if not fault_codes:
        return {}
    rows = db.scalars(select(BiFaultEdit).where(BiFaultEdit.fault_code.in_(fault_codes)))
    return {row.fault_code: row for row in rows}


def category_labels(db: Session, edits: list[BiFaultEdit]) -> dict[str, list[str]]:
    codes = {code for edit in edits for code in (edit.category_codes or [])}
    if not codes:
        return {}
    by_key = {(row.level, row.code): row for row in db.scalars(select(AbnormalCategory).where(AbnormalCategory.code.in_(codes)))}
    result: dict[str, list[str]] = {}
    for edit in edits:
        labels = []
        for level, code in enumerate(edit.category_codes or [], start=1):
            found = by_key.get((level, code))
            labels.append(category_label(found) if found is not None else code)
        result[edit.fault_code] = labels
    return result


def apply_edit(db: Session, row: BiFault, changes: dict[str, Any], editor: str | None) -> BiFaultEdit | None:
    edit = db.scalar(select(BiFaultEdit).where(BiFaultEdit.fault_code == row.fault_code))
    fresh = edit is None
    if fresh:
        edit = BiFaultEdit(fault_code=row.fault_code, edited_fields=[], baseline={})
    fields = list(edit.edited_fields or [])
    baseline = dict(edit.baseline or {})

    for name in TEXT_FIELDS:
        if name not in changes:
            continue
        value = clean(changes[name]) if changes[name] is not None else None
        reset = changes[name] is None
        if value is not None and len(value) > MAX_LENGTH[name]:
            raise EditError(f"Isi {name} terlalu panjang (maksimal {MAX_LENGTH[name]} karakter).")
        bi_value = clean(getattr(row, name))
        if reset or value == bi_value:
            setattr(edit, name, None)
            if name in fields:
                fields.remove(name)
            baseline.pop(name, None)
            continue
        setattr(edit, name, value)
        if name not in fields:
            fields.append(name)
        baseline[name] = bi_value

    if CATEGORY_FIELD in changes:
        codes = changes[CATEGORY_FIELD]
        if codes:
            edit.category_codes, _ = resolve_category_path(db, codes)
        else:
            edit.category_codes = None

    edit.edited_fields = fields
    edit.baseline = baseline
    edit.edited_by = editor
    edit.edited_at = datetime.now().astimezone()

    if not fields and not edit.category_codes:
        if not fresh:
            db.delete(edit)
        db.commit()
        return None
    if fresh:
        db.add(edit)
    db.commit()
    return edit


def reset_edits(db: Session, fault_code: str) -> bool:
    edit = db.scalar(select(BiFaultEdit).where(BiFaultEdit.fault_code == fault_code))
    if edit is None:
        return False
    db.delete(edit)
    db.commit()
    return True
