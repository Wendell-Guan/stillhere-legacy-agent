import os
import re
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.config import get_settings
from app.core.database import get_database
from app.models.stillhere import APIModel, LivenessStateValue
from app.services.actors import ActorContext, require_owner_actor

router = APIRouter(prefix="/api/admin", tags=["admin"])


def _require_admin(actor: ActorContext = Depends(require_owner_actor)) -> ActorContext:
    settings = get_settings()
    if settings.admin_uids and actor.owner_user_id not in settings.admin_uids:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin access required")
    return actor


class AdminUserRow(APIModel):
    userId: str
    email: str
    displayName: str
    livenessState: str
    lastCheckInAt: datetime | None
    checkInCount: int
    createdAt: datetime | None


class AdminUsersResponse(APIModel):
    users: list[AdminUserRow]
    total: int


class SetLivenessStateRequest(APIModel):
    state: LivenessStateValue
    reason: str = ""


class SetLivenessStateResponse(APIModel):
    ok: bool
    userId: str
    previousState: str
    newState: LivenessStateValue


class AdminStatsResponse(APIModel):
    totalUsers: int
    totalCheckIns: int
    totalJournalEntries: int
    totalAuditLogs: int


class AgentFeedRow(APIModel):
    id: str
    agentName: str
    eventType: str
    summary: str
    evidence: list[str]
    result: dict
    createdAt: datetime


class AgentFeedResponse(APIModel):
    userId: str
    livenessState: str
    recentFeed: list[AgentFeedRow]


@router.get("/stats", response_model=AdminStatsResponse)
async def get_admin_stats(_: ActorContext = Depends(_require_admin)) -> AdminStatsResponse:
    db = get_database()
    total_users, total_checkins, total_journals, total_audits = await _gather(
        db["users"].count_documents({}),
        db["checkins"].count_documents({}),
        db["journal_entries"].count_documents({}),
        db["audit_logs"].count_documents({}),
    )
    return AdminStatsResponse(
        totalUsers=total_users,
        totalCheckIns=total_checkins,
        totalJournalEntries=total_journals,
        totalAuditLogs=total_audits,
    )


@router.get("/users", response_model=AdminUsersResponse)
async def list_admin_users(_: ActorContext = Depends(_require_admin)) -> AdminUsersResponse:
    db = get_database()
    user_docs = await db["users"].find({}, {"_id": 1, "email": 1, "displayName": 1, "lastCheckInAt": 1, "createdAt": 1}).to_list(length=500)

    rows: list[AdminUserRow] = []
    for doc in user_docs:
        user_id = str(doc["_id"])
        liveness_doc = await db["liveness_state"].find_one({"userId": user_id}, {"state": 1})
        checkin_count = await db["checkins"].count_documents({"userId": user_id})
        rows.append(AdminUserRow(
            userId=user_id,
            email=doc.get("email") or "",
            displayName=doc.get("displayName") or "",
            livenessState=liveness_doc.get("state", "ACTIVE") if liveness_doc else "ACTIVE",
            lastCheckInAt=doc.get("lastCheckInAt"),
            checkInCount=checkin_count,
            createdAt=doc.get("createdAt"),
        ))

    def _sort_key(row: AdminUserRow) -> datetime:
        # PyMongo returns naive datetimes (tz_aware not set on the client), but some
        # docs have a None createdAt. Normalize every key to naive UTC so mixed
        # naive/aware values never reach a comparison (which would raise TypeError).
        created = row.createdAt
        if created is None:
            return datetime.min
        if created.tzinfo is not None:
            return created.astimezone(timezone.utc).replace(tzinfo=None)
        return created

    rows.sort(key=_sort_key, reverse=True)
    return AdminUsersResponse(users=rows, total=len(rows))


@router.post("/users/{user_id}/liveness", response_model=SetLivenessStateResponse)
async def set_liveness_state(
    user_id: str,
    payload: SetLivenessStateRequest,
    actor: ActorContext = Depends(_require_admin),
) -> SetLivenessStateResponse:
    db = get_database()
    now = datetime.now(timezone.utc)

    existing = await db["liveness_state"].find_one({"userId": user_id}, {"state": 1})
    previous_state = existing.get("state", "ACTIVE") if existing else "ACTIVE"

    await db["liveness_state"].update_one(
        {"userId": user_id},
        {
            "$set": {
                "userId": user_id,
                "state": payload.state,
                "updatedAt": now,
                "lastEvaluatedAt": now,
            },
            "$setOnInsert": {"createdAt": now},
        },
        upsert=True,
    )

    await db["audit_logs"].insert_one({
        "id": f"audit_admin_{user_id}_{int(now.timestamp())}",
        "userId": user_id,
        "agentName": "AdminOverride",
        "eventType": "liveness_override",
        "summary": f"Admin {actor.owner_user_id} set state {previous_state} → {payload.state}. {payload.reason}".strip(),
        "evidence": [f"Manual override by admin {actor.owner_user_id}"],
        "result": {"previousState": previous_state, "nextState": payload.state, "reason": payload.reason},
        "createdAt": now,
    })

    # Trigger Human Escalation Agent when state transitions to VERIFYING
    if payload.state == "VERIFYING" and previous_state != "VERIFYING":
        try:
            from app.services.escalation_agent import trigger_escalation_calls
            import asyncio
            asyncio.create_task(trigger_escalation_calls(user_id))
        except Exception:
            pass

    # Trigger Agent 3 + Agent 4 when state transitions to CONFIRMED_UNAVAILABLE
    if payload.state == "CONFIRMED_UNAVAILABLE" and previous_state != "CONFIRMED_UNAVAILABLE":
        try:
            from app.api.unlock import create_unlock_sessions_for_user
            from app.services.email_agent import send_legacy_emails_for_user
            import asyncio
            asyncio.create_task(create_unlock_sessions_for_user(user_id))
            asyncio.create_task(send_legacy_emails_for_user(user_id))
        except Exception:
            pass  # Non-blocking: don't fail the admin action if delivery fails

    return SetLivenessStateResponse(
        ok=True,
        userId=user_id,
        previousState=previous_state,
        newState=payload.state,
    )


class AdminUserDetail(APIModel):
    userId: str
    email: str
    displayName: str
    livenessState: str
    lastCheckInAt: datetime | None
    checkInCount: int
    createdAt: datetime | None
    contactCount: int
    assetCount: int
    billCount: int
    digitalAccountCount: int
    wishCount: int
    routineCount: int
    journalCount: int
    recentCheckIns: list[dict]
    recentAuditLogs: list[dict]
    profileSettings: dict
    googleSignals: list[dict]


@router.get("/users/{user_id}/agent-feed", response_model=AgentFeedResponse)
async def get_agent_feed(
    user_id: str,
    since: str | None = None,
    _: ActorContext = Depends(_require_admin),
) -> AgentFeedResponse:
    db = get_database()
    # Only agent-style rows belong in the decision feed. Actor-style audit rows
    # (record_audit_event: action/actorType/requestId, no agentName/id) are
    # routine API-audit noise — they render as empty "—" rows and their missing
    # id collides on React keys. $nin [None, ""] also excludes docs missing the field.
    query: dict = {"userId": user_id, "agentName": {"$nin": [None, ""]}}

    if since:
        try:
            since_dt = datetime.fromisoformat(since)
        except ValueError:
            # URL query decoding may convert '+' to space in tz offset (e.g. +00:00 →  00:00).
            # Repair by converting the last space before HH:MM back to '+'.
            repaired = re.sub(r' (\d{2}:\d{2})$', r'+\1', since.strip())
            try:
                since_dt = datetime.fromisoformat(repaired)
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid since parameter: must be ISO 8601 format")
        query["createdAt"] = {"$gt": since_dt}

    cursor = db["audit_logs"].find(query, {
        "_id": 0, "id": 1, "agentName": 1, "eventType": 1,
        "summary": 1, "evidence": 1, "result": 1, "createdAt": 1,
    }).sort("createdAt", -1).limit(50)

    rows = await cursor.to_list(length=50)

    liveness_doc = await db["liveness_state"].find_one({"userId": user_id}, {"state": 1})
    liveness_state = liveness_doc.get("state", "ACTIVE") if liveness_doc else "ACTIVE"

    feed_rows: list[AgentFeedRow] = []
    for row in rows:
        # Legacy audit_logs docs sometimes store `result` as a scalar (e.g. the
        # string "success") instead of the structured dict newer emitters write.
        # Normalize so the response model never rejects historical rows.
        raw_result = row.get("result")
        if isinstance(raw_result, dict):
            result = raw_result
        elif raw_result in (None, ""):
            result = {}
        else:
            result = {"status": str(raw_result)}

        raw_evidence = row.get("evidence")
        if isinstance(raw_evidence, list):
            evidence = [str(e) for e in raw_evidence]
        elif raw_evidence in (None, ""):
            evidence = []
        else:
            evidence = [str(raw_evidence)]

        # PyMongo reads datetimes back tz-naive; attach UTC so the JSON carries an
        # offset and the browser parses/sorts every row consistently.
        created = row.get("createdAt") or datetime.now(timezone.utc)
        if isinstance(created, datetime) and created.tzinfo is None:
            created = created.replace(tzinfo=timezone.utc)

        feed_rows.append(AgentFeedRow(
            id=row.get("id", ""),
            agentName=row.get("agentName") or "",
            eventType=row.get("eventType") or "",
            summary=row.get("summary") or "",
            evidence=evidence,
            result=result,
            createdAt=created,
        ))

    return AgentFeedResponse(
        userId=user_id,
        livenessState=liveness_state,
        recentFeed=feed_rows,
    )


@router.get("/users/{user_id}", response_model=AdminUserDetail)
async def get_admin_user_detail(
    user_id: str,
    _: ActorContext = Depends(_require_admin),
) -> AdminUserDetail:
    db = get_database()
    user_doc = await db["users"].find_one({"_id": user_id}) or {}
    liveness_doc = await db["liveness_state"].find_one({"userId": user_id}) or {}
    settings_doc = await db["profile_settings"].find_one({"userId": user_id}) or {}

    checkin_count = await db["checkins"].count_documents({"userId": user_id})
    journal_count = await db["journal_entries"].count_documents({"userId": user_id})

    counts = await _gather(
        db["contacts"].count_documents({"userId": user_id}),
        db["assets"].count_documents({"userId": user_id}),
        db["bills_subscriptions"].count_documents({"userId": user_id}),
        db["digital_accounts"].count_documents({"userId": user_id}),
        db["wishes"].count_documents({"userId": user_id}),
        db["routines"].count_documents({"userId": user_id}),
    )

    recent_checkins_cursor = db["checkins"].find(
        {"userId": user_id}, {"_id": 0, "id": 1, "mood": 1, "note": 1, "checkedInAt": 1}
    ).sort("checkedInAt", -1).limit(5)
    recent_checkins = await recent_checkins_cursor.to_list(length=5)

    recent_audits_cursor = db["audit_logs"].find(
        {"userId": user_id}, {"_id": 0, "eventType": 1, "summary": 1, "createdAt": 1}
    ).sort("createdAt", -1).limit(5)
    recent_audits = await recent_audits_cursor.to_list(length=5)

    google_signals_cursor = db["liveness_signals"].find(
        {"userId": user_id}, {"_id": 0, "source": 1, "label": 1, "summary": 1, "syncedAt": 1}
    )
    google_signals_raw = await google_signals_cursor.to_list(length=10)
    google_signals = [{
        **s,
        "syncedAt": s["syncedAt"].isoformat() if hasattr(s.get("syncedAt"), "isoformat") else str(s.get("syncedAt", "")),
    } for s in google_signals_raw]

    settings_clean = {k: v for k, v in settings_doc.items() if k not in ("_id", "userId")}

    return AdminUserDetail(
        userId=user_id,
        email=user_doc.get("email") or "",
        displayName=user_doc.get("displayName") or "",
        livenessState=liveness_doc.get("state", "ACTIVE"),
        lastCheckInAt=user_doc.get("lastCheckInAt"),
        checkInCount=checkin_count,
        createdAt=user_doc.get("createdAt"),
        contactCount=counts[0],
        assetCount=counts[1],
        billCount=counts[2],
        digitalAccountCount=counts[3],
        wishCount=counts[4],
        routineCount=counts[5],
        journalCount=journal_count,
        recentCheckIns=[{**ci, "checkedInAt": ci["checkedInAt"].isoformat() if hasattr(ci.get("checkedInAt"), "isoformat") else str(ci.get("checkedInAt", ""))} for ci in recent_checkins],
        recentAuditLogs=[{**a, "createdAt": a["createdAt"].isoformat() if hasattr(a.get("createdAt"), "isoformat") else str(a.get("createdAt", ""))} for a in recent_audits],
        profileSettings=settings_clean,
        googleSignals=google_signals,
    )


@router.get("/users/{user_id}/budget-snapshot")
async def get_budget_snapshot(
    user_id: str,
    _: ActorContext = Depends(_require_admin),
) -> dict:
    db = get_database()
    doc = await db["budget_snapshots"].find_one(
        {"userId": user_id}, sort=[("month", -1)]
    )
    if not doc:
        return {"hasData": False}

    return {
        "hasData": True,
        "monthlyBudgetUsd": doc.get("monthlyBudgetUsd"),
        "totalSpentUsd": doc.get("totalSpentUsd"),
        "budgetUsedPct": doc.get("budgetUsedPct"),
        "remainingUsd": doc.get("remainingUsd"),
        "status": doc.get("status"),
        "updatedAt": doc.get("updatedAt"),
    }


@router.delete("/users/{user_id}/data")
async def admin_reset_user_data(
    user_id: str,
    _: ActorContext = Depends(_require_admin),
) -> dict:
    from app.services.snapshot_store import reset_owner_data
    counts = await reset_owner_data(user_id)
    db = get_database()
    await db["liveness_state"].delete_many({"userId": user_id})
    await db["checkins"].delete_many({"userId": user_id})
    return {"ok": True, "userId": user_id, "counts": counts}


@router.post("/detect-now")
async def trigger_detection_now(
    _: ActorContext = Depends(_require_admin),
) -> dict:
    """Manually trigger Agent 2 detection cycle (useful for demos)."""
    from app.services.status_detection import run_detection_cycle
    results = await run_detection_cycle()
    return {"ok": True, "transitions": results, "count": len(results)}


@router.post("/users/{user_id}/detect-now")
async def trigger_detection_for_user(
    user_id: str,
    _: ActorContext = Depends(_require_admin),
) -> dict:
    """Manually trigger Agent 2 for a single user (useful for demos)."""
    from app.services.status_detection import evaluate_user
    result = await evaluate_user(user_id)
    return {"ok": True, "result": result or "no_change"}


class SimulateMissedRequest(APIModel):
    daysAgo: int = 4


@router.post("/users/{user_id}/simulate-missed")
async def admin_simulate_missed(
    user_id: str,
    payload: SimulateMissedRequest,
    _: ActorContext = Depends(_require_admin),
) -> dict:
    """Insert a backdated check-in for the user, then run Gemini detection.

    Demo driver: the backdated check-in is the only write here; Gemini
    (evaluate_user), the sole authoritative writer of liveness_state, produces
    the resulting state.
    """
    from app.services.liveness import insert_backdated_checkin
    from app.services.status_detection import evaluate_user

    checked_in_at = await insert_backdated_checkin(user_id, days_ago=payload.daysAgo)
    result = await evaluate_user(user_id)
    return {
        "ok": True,
        "userId": user_id,
        "simulatedCheckInAt": checked_in_at.isoformat(),
        "result": result or "no_change",
    }


@router.post("/users/{user_id}/escalate-now")
async def trigger_escalation_for_user(
    user_id: str,
    _: ActorContext = Depends(_require_admin),
) -> dict:
    """Manually trigger Human Escalation Agent (Agent 6) for a user."""
    from app.services.escalation_agent import trigger_escalation_calls
    results = await trigger_escalation_calls(user_id)
    return {"ok": True, "calls": results, "count": len(results)}


@router.delete("/users/{user_id}/reminder-logs")
async def reset_reminder_logs(
    user_id: str,
    _: ActorContext = Depends(_require_admin),
) -> dict:
    """Clear reminder cooldown logs so reminders can fire again immediately (for testing)."""
    db = get_database()
    result = await db["reminder_logs"].delete_many({"userId": user_id})
    return {"ok": True, "deleted": result.deleted_count}


DEMO_USER_ID = "demo_user_phase7"


@router.post("/seed-demo")
async def seed_demo(
    _: ActorContext = Depends(_require_admin),
) -> dict:
    """Idempotently create/reset a demo user with checkInFrequencyDays=1.

    Ensures a clean starting point for the gentle→firm escalation walk:
    ACTIVE → CHECKIN_MISSED → AT_RISK → UNRESPONSIVE (one rung per day).
    """
    db = get_database()
    now = datetime.now(timezone.utc)
    user_id = DEMO_USER_ID

    # ── upsert demo user ──
    await db["users"].update_one(
        {"_id": user_id},
        {
            "$set": {
                "email": "demo@stillhere.local",
                "displayName": "Demo User",
                "lastCheckInAt": now,
                "createdAt": now,
            },
            "$setOnInsert": {"_id": user_id},
        },
        upsert=True,
    )

    # ── upsert profile_settings with checkInFrequencyDays=1 ──
    await db["profile_settings"].update_one(
        {"userId": user_id},
        {
            "$set": {
                "checkInFrequencyDays": 1,
                "ownerPhone": "",
                "language": "English (US)",
                "dailyReminderEnabled": True,
                "emergencyVerifyAfterDays": 7,
            },
            "$setOnInsert": {"userId": user_id},
        },
        upsert=True,
    )

    # ── upsert death-verifier contact (escalation target) ──
    # Set DEMO_VERIFIER_PHONE to a real E.164 number (e.g. +14155550123) so the
    # VERIFYING escalation can place a real Vapi call to it.
    contact_id = f"demo_emergency_contact_{user_id}"
    verifier_phone = (os.environ.get("DEMO_VERIFIER_PHONE") or "").strip()
    await db["contacts"].update_one(
        {"userId": user_id, "id": contact_id},
        {
            "$set": {
                "name": "Demo Emergency Contact",
                "email": "emergency@stillhere.local",
                "phone": verifier_phone,
                "roles": ["emergency_contact", "death_verifier"],
                "verified": False,
            },
            "$setOnInsert": {"userId": user_id, "id": contact_id},
        },
        upsert=True,
    )

    # ── clear all escalation-state data so simulate starts at ACTIVE ──
    for col_name in ("checkins", "liveness_state", "reminder_logs", "audit_logs"):
        await db[col_name].delete_many({"userId": user_id})

    return {"ok": True, "userId": user_id, "checkInFrequencyDays": 1}


async def _gather(*coros):
    import asyncio
    return await asyncio.gather(*coros)


# ── System diagnostics: live checks of every external dependency ──────────────

class DiagnosticCheck(APIModel):
    name: str
    label: str
    ok: bool
    latencyMs: int
    detail: str = ""


class DiagnosticsResponse(APIModel):
    ok: bool
    checks: list[DiagnosticCheck]
    generatedAt: datetime


async def _timed_check(name: str, label: str, coro) -> DiagnosticCheck:
    import time
    start = time.monotonic()
    try:
        detail = await coro
        return DiagnosticCheck(
            name=name, label=label, ok=True,
            latencyMs=int((time.monotonic() - start) * 1000),
            detail=str(detail or "OK"),
        )
    except Exception as exc:
        return DiagnosticCheck(
            name=name, label=label, ok=False,
            latencyMs=int((time.monotonic() - start) * 1000),
            detail=f"{type(exc).__name__}: {str(exc)[:200]}",
        )


async def _diag_mongo() -> str:
    from app.core.database import ping_database
    await ping_database()
    return "connected"


async def _diag_gemini() -> str:
    import httpx
    settings = get_settings()
    if not settings.gemini_api_key:
        raise RuntimeError("GEMINI_API_KEY is not set")
    model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash")
    async with httpx.AsyncClient(timeout=20) as client:
        resp = await client.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
            params={"key": settings.gemini_api_key},
            json={
                "contents": [{"role": "user", "parts": [{"text": "ping"}]}],
                "generationConfig": {"maxOutputTokens": 1},
            },
        )
        resp.raise_for_status()
    return f"{model} responded"


async def _diag_vertex() -> str:
    import asyncio
    import httpx
    from app.api.unlock import VERTEX_URL, _get_adc_token_sync
    token = await asyncio.get_event_loop().run_in_executor(None, _get_adc_token_sync)
    async with httpx.AsyncClient(timeout=25) as client:
        resp = await client.post(
            VERTEX_URL,
            headers={"Authorization": f"Bearer {token}"},
            json={
                "contents": [{"role": "user", "parts": [{"text": "ping"}]}],
                "generationConfig": {"maxOutputTokens": 1},
            },
        )
        resp.raise_for_status()
    return "Vertex AI (ADC) responded — unlock/escalation agents OK"


async def _diag_vapi_assistant() -> str:
    import httpx
    settings = get_settings()
    if not settings.vapi_api_key:
        raise RuntimeError("VAPI_API_KEY is not set")
    if not settings.vapi_assistant_id:
        raise RuntimeError("VAPI_ASSISTANT_ID is not set")
    async with httpx.AsyncClient(timeout=12) as client:
        resp = await client.get(
            f"https://api.vapi.ai/assistant/{settings.vapi_assistant_id}",
            headers={"Authorization": f"Bearer {settings.vapi_api_key}"},
        )
        resp.raise_for_status()
        return f"assistant \"{resp.json().get('name', 'unnamed')}\" found"


async def _diag_vapi_phone() -> str:
    import httpx
    settings = get_settings()
    if not settings.vapi_api_key:
        raise RuntimeError("VAPI_API_KEY is not set")
    if not settings.vapi_phone_number_id:
        raise RuntimeError("VAPI_PHONE_NUMBER_ID is not set")
    async with httpx.AsyncClient(timeout=12) as client:
        resp = await client.get(
            f"https://api.vapi.ai/phone-number/{settings.vapi_phone_number_id}",
            headers={"Authorization": f"Bearer {settings.vapi_api_key}"},
        )
        resp.raise_for_status()
        return f"outbound number {resp.json().get('number', 'found')}"


async def _diag_resend() -> str:
    import httpx
    settings = get_settings()
    if not settings.resend_api_key:
        raise RuntimeError("RESEND_API_KEY is not set")
    async with httpx.AsyncClient(timeout=12) as client:
        resp = await client.get(
            "https://api.resend.com/domains",
            headers={"Authorization": f"Bearer {settings.resend_api_key}"},
        )
        resp.raise_for_status()
    return "API key valid"


async def _diag_firebase() -> str:
    import httpx
    settings = get_settings()
    if not settings.firebase_project_id:
        raise RuntimeError("FIREBASE_PROJECT_ID is not set")
    async with httpx.AsyncClient(timeout=12) as client:
        resp = await client.get(
            "https://www.googleapis.com/robot/v1/metadata/x509/"
            "securetoken@system.gserviceaccount.com"
        )
        resp.raise_for_status()
    return f"project {settings.firebase_project_id}, token certs reachable"


@router.get("/diagnostics", response_model=DiagnosticsResponse)
async def run_diagnostics(_: ActorContext = Depends(_require_admin)) -> DiagnosticsResponse:
    """Run live connectivity checks against every external dependency in
    parallel. Each check makes a real (cheap) API call — a green row means
    the credential works right now, not just that the env var exists."""
    import asyncio

    checks = await asyncio.gather(
        _timed_check("mongodb", "MongoDB Atlas", _diag_mongo()),
        _timed_check("gemini", "Gemini API (onboarding agent)", _diag_gemini()),
        _timed_check("vertex", "Vertex AI (call agents)", _diag_vertex()),
        _timed_check("vapi_assistant", "Vapi assistant", _diag_vapi_assistant()),
        _timed_check("vapi_phone", "Vapi phone number", _diag_vapi_phone()),
        _timed_check("resend", "Resend (legacy emails)", _diag_resend()),
        _timed_check("firebase", "Firebase Auth", _diag_firebase()),
    )

    return DiagnosticsResponse(
        ok=all(c.ok for c in checks),
        checks=list(checks),
        generatedAt=datetime.now(timezone.utc),
    )
