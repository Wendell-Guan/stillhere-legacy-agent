"""Escalation API router — Human Escalation Agent (Agent 6).

Routes:
  POST /api/escalation/trigger/{user_id}          – admin: kick off verifier calls manually
  POST /api/escalation/vapi-turn                  – Vapi Custom LLM webhook
  POST /api/escalation/vapi-turn/chat/completions – Vapi auto-appends this suffix
"""
from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app.services.escalation_agent import handle_escalation_turn, trigger_escalation_calls

router = APIRouter(prefix="/api/escalation", tags=["escalation"])


# ── Admin trigger ──────────────────────────────────────────────────────────────

@router.post("/trigger/{user_id}")
async def trigger_escalation(user_id: str):
    """Manually trigger escalation calls for a user (for testing / admin use)."""
    results = await trigger_escalation_calls(user_id)
    if not results:
        return {"message": "No death_verifier contacts found or calls failed", "calls": []}
    return {"message": f"Triggered {len(results)} escalation call(s)", "calls": results}


# ── Vapi webhook ───────────────────────────────────────────────────────────────

@router.post("/vapi-turn")
@router.post("/vapi-turn/chat/completions")
async def escalation_vapi_turn(body: dict):
    """Handles a single Vapi conversation turn for the Human Escalation Agent."""
    return await handle_escalation_turn(body)
