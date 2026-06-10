from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.api.admin import router as admin_router
from app.api.advisor import router as advisor_router
from app.api.budget import router as budget_router
from app.api.escalation import router as escalation_router
from app.api.google import router as google_router
from app.api.intake import router as intake_router
from app.api.unlock import router as unlock_router
from app.api.routes import router
from app.core.config import get_settings
from app.core.database import close_mongo_client, ensure_indexes
from app.core.scheduler import start_scheduler, stop_scheduler

# Paths that are too noisy to track (health checks, docs, vapi webhook)
_SKIP_TRACKING = {"/", "/health", "/docs", "/openapi.json", "/redoc",
                  "/api/unlock/vapi-turn", "/api/unlock/vapi-turn/chat/completions",
                  "/api/escalation/vapi-turn", "/api/escalation/vapi-turn/chat/completions"}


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
    app.include_router(advisor_router)
    app.include_router(budget_router)
    app.include_router(escalation_router)
    app.include_router(google_router)
    app.include_router(intake_router)
    app.include_router(unlock_router)

    @app.middleware("http")
    async def activity_tracking_middleware(request: Request, call_next):
        """Agent 5: record a throttled app_activity event for every authenticated API call."""
        try:
            response = await call_next(request)
        except Exception as exc:
            # BaseHTTPMiddleware re-raises exceptions from call_next, which would
            # bypass CORSMiddleware and make the browser see a CORS error instead
            # of a 500. Log the traceback for server-side visibility, then return a
            # proper JSON 500 here so CORS headers still flow to the browser.
            import traceback, sys
            print(f"\n{'=' * 60}\n500 on {request.method} {request.url.path}", file=sys.stderr)
            traceback.print_exc(file=sys.stderr)
            print("=" * 60 + "\n", file=sys.stderr)
            from fastapi.responses import JSONResponse
            return JSONResponse(
                status_code=500,
                content={"detail": f"Internal server error: {type(exc).__name__}"},
            )
        path = request.url.path
        if path not in _SKIP_TRACKING and path.startswith("/api/"):
            # Extract user_id from Authorization header or demo header — fire-and-forget
            user_id = ""
            auth = request.headers.get("authorization", "")
            if auth.startswith("Bearer "):
                # Decode Firebase UID from token without full verification (best-effort)
                try:
                    import base64, json as _json
                    payload_b64 = auth.split(".")[1]
                    payload_b64 += "=" * (-len(payload_b64) % 4)
                    claims = _json.loads(base64.urlsafe_b64decode(payload_b64))
                    user_id = claims.get("user_id") or claims.get("sub") or ""
                except Exception:
                    pass
            if not user_id:
                user_id = request.headers.get("x-demo-user-id", "")
            if user_id:
                try:
                    from app.services.activity_monitor import record_activity
                    import asyncio
                    asyncio.create_task(record_activity(
                        user_id, "app_activity",
                        {"path": path, "method": request.method, "status": response.status_code},
                        throttle=True,
                    ))
                except Exception:
                    pass
        return response

    return app


app = create_app()

