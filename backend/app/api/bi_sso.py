import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.bi_fault_edits import editor_name
from app.api.deps import get_current_admin
from app.schemas import CamelModel
from app.services import bi_sso

router = APIRouter(prefix="/bi-sync/sso", tags=["bi-faults"])

BACKEND_DIR = Path(__file__).resolve().parents[2]
COLLECTOR = BACKEND_DIR / "tools" / "bi_collect.py"
ERROR_LOG = bi_sso.ROOT / "sso_login.err"


class BiSsoLoginOut(CamelModel):
    status: str
    detail: str | None = None
    requested_by: str | None = None
    started_at: datetime | None = None
    finished_at: datetime | None = None


class BiSsoStatusOut(CamelModel):
    connected: bool
    expires_at: datetime | None = None
    login: BiSsoLoginOut


def current_status() -> BiSsoStatusOut:
    return BiSsoStatusOut(**bi_sso.token_status(), login=BiSsoLoginOut(**bi_sso.login_state()))


def interpreter() -> str:
    if sys.platform == "win32":
        windowless = Path(sys.executable).with_name("pythonw.exe")
        if windowless.exists():
            return str(windowless)
    return sys.executable


def launch_login() -> None:
    bi_sso.ROOT.mkdir(parents=True, exist_ok=True)
    with ERROR_LOG.open("ab") as errors:
        options: dict = {"cwd": str(BACKEND_DIR), "stdin": subprocess.DEVNULL, "stdout": subprocess.DEVNULL, "stderr": errors}
        if sys.platform == "win32":
            options["creationflags"] = subprocess.CREATE_NEW_PROCESS_GROUP | subprocess.CREATE_NO_WINDOW
        else:
            options["start_new_session"] = True
        subprocess.Popen([interpreter(), str(COLLECTOR), "--sso-login"], **options)


@router.get("", response_model=BiSsoStatusOut)
def sso_status(_admin=Depends(get_current_admin)) -> BiSsoStatusOut:
    return current_status()


@router.post("/login", response_model=BiSsoStatusOut, status_code=status.HTTP_202_ACCEPTED)
def sso_login(admin=Depends(get_current_admin)) -> BiSsoStatusOut:
    if bi_sso.is_running():
        raise HTTPException(status.HTTP_409_CONFLICT, "Login SSO BI sedang berjalan.")
    bi_sso.write_state(status="starting", detail=None, requested_by=editor_name(admin), started_at=time.time(), finished_at=None, pid=None)
    try:
        launch_login()
    except OSError as error:
        bi_sso.write_state(status="failed", detail="launch", finished_at=time.time())
        raise HTTPException(status.HTTP_500_INTERNAL_SERVER_ERROR, "Kolektor BI tidak bisa dijalankan.") from error
    return current_status()
