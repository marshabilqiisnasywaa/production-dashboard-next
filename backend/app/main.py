import os

from fastapi_radar import Radar
from app.db.session import engine

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import admin, auth, dm_groups, face, face_scan, health, holidays, lines, meetings, notifications, papercards, photos, public, sqdip, workshop_meetings
from app.api.external import integration
from app.core.config import settings
from app.api import abnormal_categories
from app.api import bi_fault_edits, bi_faults, bi_sso
from app.api import leader_mpv
from app.api import leader_assignments
from app.api import history_import
from app.api import fivewhy
from app.api import flowcharts
from app.api import flowcharts
from app.api import fivewhy_analyses
from app.api import mechanism_board


app = FastAPI(title="Production Dashboard API")

if os.getenv("ENABLE_RADAR") == "1":
    radar = Radar(
        app,
        db_engine=engine,
        capture_sql_bindings=False,
    )
    radar.create_tables()

import asyncio

from app.db.session import SessionLocal
from app.services.face.antispoof import load_models
from app.services.face.engine import get_model
from app.services.face.matcher import matcher
from app.services.teamtalk_scheduler import run_teamtalk_scheduler


@app.on_event("startup")
async def startup() -> None:
    get_model()
    if settings.face_antispoof_enabled:
        load_models()
    with SessionLocal() as db:
        matcher.reload(db)
    if settings.teamtalk_enabled and settings.teamtalk_webhook_url:
        asyncio.create_task(run_teamtalk_scheduler())


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=settings.cors_origin_regex,
    allow_methods=["*"],
    allow_headers=["*"],
)

for module in (health, auth, face, face_scan, photos, public, lines, admin, papercards, meetings, notifications, dm_groups, workshop_meetings, leader_mpv, leader_assignments, holidays, sqdip, history_import, fivewhy, flowcharts, flowcharts, fivewhy_analyses, abnormal_categories, bi_faults, bi_fault_edits, bi_sso, integration):
    app.include_router(module.router, prefix="/api")

for module in (health, auth, face, face_scan, photos, public, lines, admin, papercards, meetings, notifications, dm_groups, workshop_meetings, leader_mpv, leader_assignments, holidays, sqdip, history_import, fivewhy, flowcharts, fivewhy_analyses, mechanism_board):
    app.include_router(module.router, prefix="/api")
