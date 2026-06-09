"""Budget Agent API router.

GET  /api/budget/summary          — current usage snapshot (owner)
POST /api/admin/budget/check      — trigger check for all users (admin)
POST /api/admin/budget/{user_id}/check — trigger check for one user (admin)
"""
from fastapi import APIRouter, Depends

from app.services.actors import ActorContext, require_owner_actor
from app.services.budget_agent import collect_usage_summary, run_budget_check, run_budget_check_all

router = APIRouter(tags=["budget"])


@router.get("/api/budget/summary")
async def get_budget_summary(actor: ActorContext = Depends(require_owner_actor)):
    """Return current API usage and cost summary for the logged-in user."""
    summary = await collect_usage_summary(days=30)
    return summary


@router.post("/api/admin/budget/check")
async def trigger_budget_check_all():
    """Admin: run budget check for all users."""
    results = await run_budget_check_all()
    return {"ok": True, "results": results}


@router.post("/api/admin/budget/{user_id}/check")
async def trigger_budget_check_user(user_id: str):
    """Admin: run budget check for a single user."""
    result = await run_budget_check(user_id)
    return {"ok": True, "userId": user_id, **result}
