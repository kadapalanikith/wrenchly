import logging

from fastapi import APIRouter, Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.db import get_db
from app.core.deps import Ctx, current_user
from app.core.errors import install_error_handlers
from app.models import DeviceToken
from app.modules.auth.router import me_router
from app.modules.auth.router import router as auth_router
from app.modules.billing.router import public_router
from app.modules.billing.router import router as billing_router
from app.modules.crm.router import router as crm_router
from app.modules.dashboard.router import router as dashboard_router
from app.modules.garages.router import router as garage_router
from app.modules.inventory.router import router as inventory_router
from app.modules.jobs.router import router as jobs_router
from app.modules.voice.router import router as voice_router

logging.basicConfig(level=logging.INFO, format='{"t":"%(asctime)s","lvl":"%(levelname)s","log":"%(name)s","msg":"%(message)s"}')


class DeviceIn(BaseModel):
    fcm_token: str = Field(min_length=10, max_length=4096)


def create_app() -> FastAPI:
    s = get_settings()
    app = FastAPI(title="Wrenchly API", version="0.1.0", docs_url="/docs", openapi_url="/openapi.json")
    install_error_handlers(app)
    app.add_middleware(CORSMiddleware, allow_origins=s.cors_origin_list, allow_methods=["*"],
                       allow_headers=["Authorization", "Content-Type", "If-Match", "Idempotency-Key"], allow_credentials=False)

    v1 = APIRouter(prefix="/v1")
    for r in (auth_router, me_router, garage_router, crm_router, jobs_router, billing_router, inventory_router,
              dashboard_router, voice_router):
        v1.include_router(r)

    @v1.post("/devices", status_code=204, tags=["notifications"])
    def register_device(body: DeviceIn, ctx: Ctx = Depends(current_user)):
        existing = ctx.db.scalar(select(DeviceToken).where(DeviceToken.fcm_token == body.fcm_token))
        if existing:
            existing.user_id = ctx.user.id
        else:
            ctx.db.add(DeviceToken(user_id=ctx.user.id, fcm_token=body.fcm_token))

    app.include_router(v1)
    app.include_router(public_router)

    @app.get("/healthz", include_in_schema=False)
    def healthz():
        return {"ok": True}

    @app.get("/readyz", include_in_schema=False)
    def readyz(db: Session = Depends(get_db, scope="function")):
        db.execute(text("SELECT 1"))
        return {"ok": True}

    return app


app = create_app()
