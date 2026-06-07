from typing import Any

from fastapi import Depends

from app.services.actors import ActorContext, get_owner_actor


async def get_current_user_id(
    actor: ActorContext = Depends(get_owner_actor)
) -> str:
    """Backward-compatible owner user dependency."""
    return actor.owner_user_id


def public_doc(document: dict[str, Any]) -> dict[str, Any]:
    cleaned = dict(document)
    cleaned.pop("_id", None)
    cleaned.pop("userId", None)
    cleaned.pop("createdAt", None)
    cleaned.pop("updatedAt", None)
    return cleaned

