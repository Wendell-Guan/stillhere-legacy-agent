from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.admin import router as admin_router
from app.api.google import router as google_router
from app.api.intake import router as intake_router
from app.api.unlock import router as unlock_router
from app.api.routes import router
from app.core.config import get_settings
from app.core.database import close_mongo_client, ensure_indexes
from app.core.scheduler import start_scheduler, stop_scheduler


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = get_settings()
    if settings.is_mongo_configured:
        await ensure_indexes()

    start_scheduler()

    yield

    stop_scheduler()
    await close_mongo_client()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="StillHere API",
        version="0.1.0",
        description="FastAPI backend for StillHere's MongoDB-backed MVP.",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(router)
    app.include_router(admin_router)
    app.include_router(google_router)
    app.include_router(intake_router)
    app.include_router(unlock_router)
    return app


app = create_app()

