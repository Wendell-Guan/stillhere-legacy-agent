import base64
from datetime import datetime, timezone

from fastapi import APIRouter, Depends

from app.core.config import get_settings
from app.core.database import get_database
from app.models.stillhere import APIModel, PersonalIdentity
from app.services.actors import ActorContext, require_owner_actor

router = APIRouter(prefix="/api/intake", tags=["intake"])


class ScanIdRequest(APIModel):
    imageBase64: str
    mimeType: str = "image/jpeg"


class ScanIdResponse(APIModel):
    ok: bool
    extracted: PersonalIdentity


class SaveIdentityResponse(APIModel):
    ok: bool
    userId: str


@router.post("/scan-id", response_model=ScanIdResponse)
async def scan_id_document(
    payload: ScanIdRequest,
    actor: ActorContext = Depends(require_owner_actor),
) -> ScanIdResponse:
    settings = get_settings()
    try:
        from google import genai
        from google.genai import types
    except ImportError as exc:
        raise RuntimeError("google-genai is not installed") from exc

    image_bytes = base64.b64decode(payload.imageBase64)

    client = genai.Client(api_key=settings.gemini_api_key)
    response = client.models.generate_content(
        model=settings.stillhere_gemini_model,
        contents=[
            types.Part.from_bytes(data=image_bytes, mime_type=payload.mimeType),
            (
                "This is a government-issued ID document (driver's license or passport). "
                "Extract the following fields exactly as printed. "
                "Return empty string for fields not visible. "
                "Fields: legalFullName, dateOfBirth (YYYY-MM-DD), homeAddress, idNumber, idType. "
                "Only extract what is clearly visible on the document."
            ),
        ],
        config=types.GenerateContentConfig(
            temperature=0.0,
            response_mime_type="application/json",
            response_schema=PersonalIdentity,
        ),
    )

    extracted = PersonalIdentity.model_validate_json(response.text or "{}")
    return ScanIdResponse(ok=True, extracted=extracted)


@router.post("/identity", response_model=SaveIdentityResponse)
async def save_identity(
    identity: PersonalIdentity,
    actor: ActorContext = Depends(require_owner_actor),
) -> SaveIdentityResponse:
    db = get_database()
    user_id = actor.owner_user_id
    now = datetime.now(timezone.utc)

    await db["personal_identity"].replace_one(
        {"userId": user_id},
        {"userId": user_id, **identity.model_dump(), "updatedAt": now},
        upsert=True,
    )
    await db["event_stream"].insert_one({
        "userId": user_id,
        "actor_type": "user",
        "event_type": "IDENTITY_SAVED",
        "summary": f"Personal identity profile saved for {user_id}",
        "timestamp": now,
    })
    return SaveIdentityResponse(ok=True, userId=user_id)


@router.get("/identity", response_model=PersonalIdentity)
async def get_identity(
    actor: ActorContext = Depends(require_owner_actor),
) -> PersonalIdentity:
    db = get_database()
    doc = await db["personal_identity"].find_one({"userId": actor.owner_user_id}) or {}
    return PersonalIdentity(**{k: v for k, v in doc.items() if k not in ("_id", "userId", "updatedAt")})
