"""Legacy Plan Advisor API — exposes the ADK + MongoDB MCP agent."""
from fastapi import APIRouter, Depends

from app.services.actors import ActorContext, require_owner_actor

router = APIRouter(prefix="/api/advisor", tags=["advisor"])


@router.get("/legacy-plan")
async def get_legacy_plan_advice(
    actor: ActorContext = Depends(require_owner_actor),
) -> dict:
    """
    Run the Legacy Plan Advisor agent for the current user.
    Uses Google ADK + MongoDB MCP Server to read the user's plan and
    return a Gemini-generated readiness score and personalised advice.
    """
    from app.services.legacy_advisor_agent import run_legacy_advisor

    result = await run_legacy_advisor(actor.owner_user_id)
    return {"ok": True, "userId": actor.owner_user_id, "advice": result}
