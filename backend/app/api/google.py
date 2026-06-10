from datetime import datetime, timedelta, timezone

import httpx
from fastapi import APIRouter, Depends

from app.core.database import get_database
from app.models.stillhere import APIModel
from app.services.actors import ActorContext, require_owner_actor

router = APIRouter(prefix="/api/google", tags=["google"])

_CAL = "https://www.googleapis.com/calendar/v3"
_FIT = "https://www.googleapis.com/fitness/v1"
_GMAIL = "https://www.googleapis.com/gmail/v1"
_DRIVE = "https://www.googleapis.com/drive/v3"
_PHOTOS = "https://photoslibrary.googleapis.com/v1"


class GoogleSyncRequest(APIModel):
    access_token: str


class GoogleSourceRow(APIModel):
    source: str
    label: str
    connected: bool
    lastSyncAt: datetime | None
    summary: str


class GoogleSourcesResponse(APIModel):
    sources: list[GoogleSourceRow]


class GoogleSyncResponse(APIModel):
    ok: bool
    userId: str
    synced: list[str]
    failed: list[str]


async def _fetch_calendar(client: httpx.AsyncClient, token: str) -> dict:
    now = datetime.now(timezone.utc)
    r = await client.get(
        f"{_CAL}/calendars/primary/events",
        headers={"Authorization": f"Bearer {token}"},
        params={
            "maxResults": "10",
            "orderBy": "startTime",
            "singleEvents": "true",
            "timeMin": now.isoformat(),
            "timeMax": (now + timedelta(days=30)).isoformat(),
        },
        timeout=10.0,
    )
    r.raise_for_status()
    items = r.json().get("items", [])
    return {
        "event_count": len(items),
        "next_event": items[0].get("summary", "") if items else None,
        "next_event_at": (items[0].get("start") or {}).get("dateTime") if items else None,
    }


async def _fetch_fit(client: httpx.AsyncClient, token: str) -> dict:
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    r = await client.post(
        f"{_FIT}/users/me/dataset:aggregate",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "aggregateBy": [{"dataTypeName": "com.google.step_count.delta"}],
            "bucketByTime": {"durationMillis": 86400000},
            "startTimeMillis": int(today_start.timestamp() * 1000),
            "endTimeMillis": int(now.timestamp() * 1000),
        },
        timeout=10.0,
    )
    r.raise_for_status()
    steps = 0
    for bucket in r.json().get("bucket", []):
        for dataset in bucket.get("dataset", []):
            for point in dataset.get("point", []):
                for val in point.get("value", []):
                    steps += val.get("intVal", 0)
    return {"steps_today": steps}


async def _fetch_gmail(client: httpx.AsyncClient, token: str) -> dict:
    r = await client.get(
        f"{_GMAIL}/users/me/profile",
        headers={"Authorization": f"Bearer {token}"},
        timeout=10.0,
    )
    r.raise_for_status()
    data = r.json()
    return {
        "email": data.get("emailAddress"),
        "messages_total": data.get("messagesTotal", 0),
        "threads_total": data.get("threadsTotal", 0),
    }


async def _fetch_drive(client: httpx.AsyncClient, token: str) -> dict:
    r = await client.get(
        f"{_DRIVE}/files",
        headers={"Authorization": f"Bearer {token}"},
        params={"pageSize": "5", "orderBy": "modifiedTime desc", "fields": "files(name,modifiedTime)"},
        timeout=10.0,
    )
    r.raise_for_status()
    files = r.json().get("files", [])
    return {
        "file_count": len(files),
        "last_modified_at": files[0].get("modifiedTime") if files else None,
        "last_file_name": files[0].get("name") if files else None,
    }


async def _fetch_photos(client: httpx.AsyncClient, token: str) -> dict:
    r = await client.get(
        f"{_PHOTOS}/mediaItems",
        headers={"Authorization": f"Bearer {token}"},
        params={"pageSize": "5"},
        timeout=10.0,
    )
    r.raise_for_status()
    items = r.json().get("mediaItems", [])
    latest = items[0].get("mediaMetadata", {}).get("creationTime") if items else None
    return {"photo_count": len(items), "last_photo_at": latest}


_FETCHERS = {
    "calendar": _fetch_calendar,
    "fit": _fetch_fit,
    "gmail": _fetch_gmail,
    "drive": _fetch_drive,
    "photos": _fetch_photos,
}

_LABELS = {
    "calendar": "Google Calendar",
    "fit": "Google Fit",
    "gmail": "Gmail",
    "drive": "Google Drive",
    "photos": "Google Photos",
}


def _summarize(source: str, data: dict) -> str:
    if source == "calendar":
        n = data.get("event_count", 0)
        nxt = data.get("next_event")
        return (f"{n} upcoming event(s)" + (f", next: {nxt}" if nxt else "")) if n else "No events in the next 30 days"
    if source == "fit":
        return f"{data.get('steps_today', 0):,} steps today"
    if source == "gmail":
        return f"{data.get('messages_total', 0):,} total messages"
    if source == "drive":
        name = data.get("last_file_name")
        return f"Recent file: {name}" if name else "No file activity"
    if source == "photos":
        t = data.get("last_photo_at")
        if t:
            try:
                dt = datetime.fromisoformat(t.replace("Z", "+00:00"))
                return f"Recent photo: {dt.strftime('%m/%d %H:%M')}"
            except Exception:
                return "Recent photo activity"
        return "No photo activity"
    return "Connected"


@router.post("/sync", response_model=GoogleSyncResponse)
async def sync_google(
    payload: GoogleSyncRequest,
    actor: ActorContext = Depends(require_owner_actor),
) -> GoogleSyncResponse:
    db = get_database()
    user_id = actor.owner_user_id
    now = datetime.now(timezone.utc)
    token = payload.access_token
    synced: list[str] = []
    failed: list[str] = []

    async with httpx.AsyncClient() as client:
        for source, fetcher in _FETCHERS.items():
            try:
                data = await fetcher(client, token)
                await db["liveness_signals"].replace_one(
                    {"userId": user_id, "source": source},
                    {
                        "userId": user_id,
                        "source": source,
                        "label": _LABELS[source],
                        "data": data,
                        "summary": _summarize(source, data),
                        "syncedAt": now,
                        "event_type": "THIRD_PARTY_LIVENESS_SIGNAL",
                    },
                    upsert=True,
                )
                synced.append(source)
            except Exception:
                failed.append(source)

    # write a single event_stream entry
    await db["event_stream"].insert_one({
        "userId": user_id,
        "actor_type": "user",
        "event_type": "GOOGLE_SYNC",
        "summary": f"Synced {len(synced)} Google source(s): {', '.join(synced)}",
        "synced": synced,
        "failed": failed,
        "timestamp": now,
    })

    return GoogleSyncResponse(ok=True, userId=user_id, synced=synced, failed=failed)


@router.get("/sources", response_model=GoogleSourcesResponse)
async def get_google_sources(
    actor: ActorContext = Depends(require_owner_actor),
) -> GoogleSourcesResponse:
    db = get_database()
    user_id = actor.owner_user_id
    rows: list[GoogleSourceRow] = []

    for source, label in _LABELS.items():
        doc = await db["liveness_signals"].find_one({"userId": user_id, "source": source})
        if doc:
            rows.append(GoogleSourceRow(
                source=source,
                label=label,
                connected=True,
                lastSyncAt=doc.get("syncedAt"),
                summary=doc.get("summary", "Connected"),
            ))
        else:
            rows.append(GoogleSourceRow(
                source=source,
                label=label,
                connected=False,
                lastSyncAt=None,
                summary="Not connected",
            ))

    return GoogleSourcesResponse(sources=rows)
