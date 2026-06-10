"""Budget / Cost Agent — monitors API spending and alerts billing contacts.

Data sources:
  - Vertex AI token usage  → Google Cloud Monitoring API
  - Vapi call costs        → Vapi /call list API
  - Internal events        → MongoDB activity_events

Alert flow:
  1. Budget < WARNING_PCT  → email billing contact
  2. No action in 3 days   → Vapi phone call
  3. Budget exhausted      → pause non-critical agents

Gemini is used to synthesize the usage data and decide whether
to alert, what urgency level to use, and what message to send.
"""
from __future__ import annotations

import asyncio
import logging
import os
from datetime import datetime, timedelta, timezone
from typing import Any

import httpx

from app.core.config import get_settings
from app.core.database import get_database

logger = logging.getLogger(__name__)

GCP_PROJECT       = os.getenv("STILLHERE_GOOGLE_CLOUD_PROJECT", os.getenv("GOOGLE_CLOUD_PROJECT", "stillhere-498702"))
GEMINI_MODEL      = os.getenv("GEMINI_MODEL", "gemini-3.5-flash")
VERTEX_URL        = (
    f"https://aiplatform.googleapis.com/v1/projects/{GCP_PROJECT}"
    f"/locations/global/publishers/google/models/{GEMINI_MODEL}:generateContent"
)

# Pricing estimates (as of 2025)
GEMINI_INPUT_PRICE_PER_1K  = 0.000125   # $0.125 / 1M tokens
GEMINI_OUTPUT_PRICE_PER_1K = 0.000375   # $0.375 / 1M tokens
MONTHLY_BUDGET_USD         = float(os.getenv("MONTHLY_BUDGET_USD", "20.0"))
WARNING_PCT                = float(os.getenv("BUDGET_WARNING_PCT", "0.75"))   # alert at 75%
CRITICAL_PCT               = float(os.getenv("BUDGET_CRITICAL_PCT", "0.90"))  # call at 90%

_adc_cache: dict = {}


def _get_adc_token_sync() -> str:
    import google.auth, google.auth.transport.requests
    cached = _adc_cache.get("expiry")
    if cached and cached > datetime.now(timezone.utc) + timedelta(minutes=5):
        return _adc_cache["token"]
    creds, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/cloud-platform"])
    req = google.auth.transport.requests.Request()
    creds.refresh(req)
    _adc_cache["token"] = creds.token
    _adc_cache["expiry"] = (
        creds.expiry.replace(tzinfo=timezone.utc) if creds.expiry
        else datetime.now(timezone.utc) + timedelta(hours=1)
    )
    return creds.token


# ── Data collection ───────────────────────────────────────────────────────────

async def _fetch_vertex_token_usage(days: int = 30) -> dict[str, int]:
    """Pull Vertex AI token usage from Cloud Monitoring."""
    token = await asyncio.get_event_loop().run_in_executor(None, _get_adc_token_sync)
    results = {"input_tokens": 0, "output_tokens": 0}

    for metric_suffix, key in [
        ("quota/global_generate_content_input_tokens_per_minute_per_base_model/usage", "input_tokens"),
        ("quota/global_generate_content_output_tokens_per_minute_per_base_model/usage", "output_tokens"),
    ]:
        try:
            async with httpx.AsyncClient(timeout=15) as client:
                resp = await client.post(
                    f"https://monitoring.googleapis.com/v3/projects/{GCP_PROJECT}/timeSeries:query",
                    headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
                    json={"query": f"fetch aiplatform.googleapis.com/{metric_suffix} | within {days}d"},
                )
                data = resp.json()
                total = 0
                for ts in data.get("timeSeriesData", []):
                    for point in ts.get("pointData", []):
                        for val in point.get("values", []):
                            total += int(val.get("int64Value", 0))
                results[key] = total
        except Exception as exc:
            logger.warning("Failed to fetch Vertex metric %s: %s", metric_suffix, exc)

    return results


async def _fetch_vapi_costs(days: int = 30) -> dict[str, Any]:
    """Pull Vapi call history and total cost."""
    settings = get_settings()
    if not settings.vapi_api_key:
        return {"call_count": 0, "total_cost_usd": 0.0, "calls": []}

    try:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.get(
                "https://api.vapi.ai/call",
                headers={"Authorization": f"Bearer {settings.vapi_api_key}"},
                params={"limit": 1000},
            )
            calls = resp.json() if resp.status_code == 200 else []

        if not isinstance(calls, list):
            calls = []

        cutoff = datetime.now(timezone.utc) - timedelta(days=days)
        recent = []
        for c in calls:
            created = c.get("createdAt", "")
            try:
                if datetime.fromisoformat(created.replace("Z", "+00:00")) >= cutoff:
                    recent.append(c)
            except Exception:
                pass

        total_cost = sum(float(c.get("cost", 0) or 0) for c in recent)
        return {
            "call_count": len(recent),
            "total_cost_usd": round(total_cost, 4),
            "avg_cost_per_call": round(total_cost / len(recent), 4) if recent else 0,
        }
    except Exception as exc:
        logger.warning("Failed to fetch Vapi costs: %s", exc)
        return {"call_count": 0, "total_cost_usd": 0.0}


async def collect_usage_summary(days: int = 30) -> dict[str, Any]:
    """Aggregate all API costs into a single summary dict."""
    vertex, vapi = await asyncio.gather(
        _fetch_vertex_token_usage(days),
        _fetch_vapi_costs(days),
    )

    gemini_cost = (
        vertex["input_tokens"]  / 1000 * GEMINI_INPUT_PRICE_PER_1K +
        vertex["output_tokens"] / 1000 * GEMINI_OUTPUT_PRICE_PER_1K
    )
    total_spent = round(gemini_cost + vapi["total_cost_usd"], 4)
    budget_pct  = round(total_spent / MONTHLY_BUDGET_USD, 4) if MONTHLY_BUDGET_USD else 0

    return {
        "periodDays": days,
        "monthlyBudgetUsd": MONTHLY_BUDGET_USD,
        "totalSpentUsd": total_spent,
        "budgetUsedPct": budget_pct,
        "remainingUsd": round(MONTHLY_BUDGET_USD - total_spent, 4),
        "gemini": {
            "inputTokens": vertex["input_tokens"],
            "outputTokens": vertex["output_tokens"],
            "estimatedCostUsd": round(gemini_cost, 4),
        },
        "vapi": vapi,
        "warningThreshold": WARNING_PCT,
        "criticalThreshold": CRITICAL_PCT,
        "status": (
            "critical" if budget_pct >= CRITICAL_PCT else
            "warning"  if budget_pct >= WARNING_PCT  else
            "ok"
        ),
    }


# ── Gemini analysis ───────────────────────────────────────────────────────────

BUDGET_AGENT_SYSTEM = """\
You are the StillHere Budget Agent. You monitor API spending and protect
the service from running out of funds — which would prevent legacy messages
from being delivered to loved ones.

Your job:
1. Analyze the current usage summary.
2. Decide if an alert should be sent to the billing contact.
3. Choose urgency level: "none", "warning", or "critical".
4. Write a friendly, non-technical message for the billing contact (a family member or friend).
   - Never mention "API", "tokens", "Vertex AI", "Vapi" or technical terms.
   - Frame it as: the service that keeps [owner]'s legacy messages safe needs renewal.
   - If critical, be warm but clear that action is needed soon.
5. Call the budget_decision function with your decision.
"""

BUDGET_TOOL: dict[str, Any] = {
    "functionDeclarations": [{
        "name": "budget_decision",
        "description": "Record the budget agent's decision and compose the alert message.",
        "parameters": {
            "type": "object",
            "required": ["urgency", "shouldAlert", "emailSubject", "emailBody", "callScript"],
            "properties": {
                "urgency":      {"type": "string", "enum": ["none", "warning", "critical"]},
                "shouldAlert":  {"type": "boolean"},
                "emailSubject": {"type": "string"},
                "emailBody":    {"type": "string", "description": "Plain-text email body, friendly tone, no technical jargon."},
                "callScript":   {"type": "string", "description": "Short script for Vapi phone call, 2-3 sentences max."},
                "reason":       {"type": "string"},
            },
        },
    }]
}


async def _call_budget_gemini(summary: dict, owner_name: str, user_id: str = "") -> dict[str, Any]:
    """ADK + MongoDB MCP budget decision agent.

    Gemini reads historical budget_alerts and budget_snapshots from MongoDB
    via MCP to make a context-aware decision (e.g. suppress if alerted recently).
    """
    import json as _json
    from google.adk.agents import LlmAgent
    from google.adk.agents.run_config import RunConfig
    from google.adk.runners import Runner
    from google.adk.sessions import InMemorySessionService
    from google.genai import types
    from app.core.config import get_settings as _gs
    from app.services.mongo_mcp import mongo_mcp

    settings = _gs()
    _decision: dict[str, Any] = {}

    def budget_decision(
        urgency: str,
        shouldAlert: bool,
        emailSubject: str = "",
        emailBody: str = "",
        callScript: str = "",
        reason: str = "",
    ) -> str:
        """Record the budget alert decision."""
        _decision.update({
            "urgency": urgency,
            "shouldAlert": shouldAlert,
            "emailSubject": emailSubject,
            "emailBody": emailBody,
            "callScript": callScript,
            "reason": reason,
        })
        return "Decision recorded."

    prompt = (
        f"Owner: {owner_name}\n"
        f"Current usage summary:\n{_json.dumps(summary, indent=2)}\n\n"
        f"Use the MongoDB `find` tool to check `budget_alerts` collection "
        f"for userId='{user_id}' to see if we already alerted recently. "
        f"Then call budget_decision with your recommendation.\n\n"
        f"{BUDGET_AGENT_SYSTEM}"
    )

    try:
        async with mongo_mcp() as mcp:
            agent = LlmAgent(
                name="budget_decision_agent",
                model=settings.stillhere_gemini_model or "gemini-2.0-flash",
                description="Decides whether to send a budget alert for StillHere.",
                instruction="You are the StillHere Budget Agent. Analyse usage and decide on alerts.",
                tools=[mcp, budget_decision],
            )
            session_service = InMemorySessionService()
            sid = f"budget_{user_id or 'system'}"
            await session_service.create_session(
                app_name="stillhere_budget", user_id=user_id or "system", session_id=sid)
            runner = Runner(agent=agent, app_name="stillhere_budget",
                            session_service=session_service)
            async for _ in runner.run_async(
                user_id=user_id or "system", session_id=sid,
                new_message=types.Content(role="user", parts=[types.Part(text=prompt)]),
                run_config=RunConfig(max_llm_calls=6),
            ):
                pass
    except Exception as exc:
        logger.warning("ADK budget agent error: %s", exc)

    return _decision or {"urgency": "none", "shouldAlert": False}


# ── Alert delivery ─────────────────────────────────────────────────────────────

async def _send_budget_email(
    to_email: str, to_name: str,
    subject: str, body: str,
    owner_name: str,
) -> bool:
    """Send budget alert email via Resend."""
    try:
        import resend
        settings = get_settings()
        resend.api_key = settings.resend_api_key or os.getenv("RESEND_API_KEY", "")

        html = f"""
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="font-family:Georgia,serif;background:#fffaf4;margin:0;padding:0">
  <div style="max-width:560px;margin:40px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,.08)">
    <div style="background:#1a1a2e;padding:28px 32px;text-align:center">
      <p style="color:#c9a96e;font-size:22px;font-weight:bold;margin:0;letter-spacing:2px">STILLHERE</p>
      <p style="color:#fffaf4;font-size:12px;margin:6px 0 0;opacity:.7">Legacy & Budget Notice</p>
    </div>
    <div style="padding:32px">
      <p style="color:#1a1a2e;font-size:16px;line-height:1.7">{body.replace(chr(10), '<br>')}</p>
      <div style="background:#fff8e8;border:1px solid #c9a96e;border-radius:12px;padding:20px;margin:24px 0;text-align:center">
        <p style="color:#8b6914;font-size:14px;margin:0 0 12px">Keep {owner_name}'s legacy safe</p>
        <a href="{os.getenv('APP_URL', 'http://localhost:3000')}/renew?for={owner_name}" style="background:#c9a96e;color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:bold;font-size:15px">
          Renew Service
        </a>
      </div>
      <p style="color:#888;font-size:12px;text-align:center;margin-top:24px">
        Questions? Reply to this email or call us.<br>
        StillHere — heretoday.cards
      </p>
    </div>
  </div>
</body>
</html>"""

        resend.Emails.send({
            "from": settings.resend_from_email or "StillHere <hello@heretoday.cards>",
            "to": [f"{to_name} <{to_email}>"],
            "subject": subject,
            "html": html,
        })
        return True
    except Exception as exc:
        logger.error("Budget email failed: %s", exc)
        return False


async def _send_budget_call(phone: str, name: str, script: str, user_id: str) -> bool:
    """Initiate a Vapi call to the billing contact."""
    settings = get_settings()
    if not settings.vapi_api_key:
        return False
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.post(
                "https://api.vapi.ai/call/phone",
                headers={"Authorization": f"Bearer {settings.vapi_api_key}"},
                json={
                    "assistantId": settings.vapi_assistant_id,
                    "phoneNumberId": settings.vapi_phone_number_id,
                    "assistantOverrides": {
                        "firstMessage": script,
                        "endCallPhrases": ["goodbye.", "thank you. goodbye"],
                    },
                    "customer": {"number": phone, "name": name},
                    "metadata": {"userId": user_id, "purpose": "budget_alert"},
                },
            )
            return resp.status_code == 201
    except Exception as exc:
        logger.error("Budget call failed: %s", exc)
        return False


# ── Main entry point ──────────────────────────────────────────────────────────

async def run_budget_check(user_id: str) -> dict[str, Any]:
    """
    Full budget check cycle for one user.
    Called by the scheduler or admin endpoint.
    """
    db      = get_database()
    now     = datetime.now(timezone.utc)
    summary = await collect_usage_summary(days=30)

    # Store snapshot in MongoDB
    await db["budget_snapshots"].update_one(
        {"userId": user_id, "month": now.strftime("%Y-%m")},
        {"$set": {**summary, "userId": user_id, "month": now.strftime("%Y-%m"), "updatedAt": now}},
        upsert=True,
    )

    if summary["status"] == "ok":
        logger.info("Budget OK for %s: %.0f%% used", user_id, summary["budgetUsedPct"] * 100)
        return {"status": "ok", "summary": summary}

    # Look up owner name
    user_doc   = await db["users"].find_one({"_id": user_id}) or {}
    owner_name = (user_doc.get("displayName") or "the account holder").split()[0]

    # Ask Gemini to compose the alert
    decision = await _call_budget_gemini(summary, owner_name, user_id=user_id)
    if not decision.get("shouldAlert"):
        return {"status": "no_alert", "summary": summary, "decision": decision}

    # Find billing contact — prefer emergency_contact, fallback to any contact with email
    billing_contact = (
        await db["contacts"].find_one({"userId": user_id, "roles": "emergency_contact", "email": {"$ne": ""}}) or
        await db["contacts"].find_one({"userId": user_id, "email": {"$ne": ""}})
    )

    # Check if we already alerted recently (avoid spam)
    recent_alert = await db["budget_alerts"].find_one({
        "userId": user_id,
        "urgency": decision.get("urgency"),
        "createdAt": {"$gte": now - timedelta(days=3)},
    })
    if recent_alert:
        logger.info("Budget alert suppressed (already sent within 3 days) for %s", user_id)
        return {"status": "suppressed", "summary": summary}

    sent_email = sent_call = False

    if billing_contact and billing_contact.get("email"):
        sent_email = await _send_budget_email(
            to_email=billing_contact["email"],
            to_name=billing_contact.get("name", ""),
            subject=decision.get("emailSubject", f"Action needed: {owner_name}'s StillHere service"),
            body=decision.get("emailBody", ""),
            owner_name=owner_name,
        )

    # Phone call only for critical level
    if decision.get("urgency") == "critical" and billing_contact and billing_contact.get("phone"):
        sent_call = await _send_budget_call(
            phone=billing_contact["phone"],
            name=billing_contact.get("name", ""),
            script=decision.get("callScript", f"Hello, this is StillHere calling about {owner_name}'s account."),
            user_id=user_id,
        )

    # Log the alert
    await db["budget_alerts"].insert_one({
        "userId": user_id,
        "urgency": decision.get("urgency"),
        "budgetUsedPct": summary["budgetUsedPct"],
        "totalSpentUsd": summary["totalSpentUsd"],
        "sentEmail": sent_email,
        "sentCall": sent_call,
        "decision": decision,
        "createdAt": now,
    })

    logger.info(
        "Budget alert sent for %s: urgency=%s email=%s call=%s (%.0f%% used)",
        user_id, decision.get("urgency"), sent_email, sent_call,
        summary["budgetUsedPct"] * 100,
    )

    return {
        "status": decision.get("urgency"),
        "summary": summary,
        "sentEmail": sent_email,
        "sentCall": sent_call,
    }


async def run_budget_check_all() -> list[dict]:
    """Run budget check for all active users."""
    db = get_database()
    user_ids = [str(d["_id"]) async for d in db["users"].find({}, {"_id": 1})]
    results = []
    for uid in user_ids:
        try:
            result = await run_budget_check(uid)
            results.append({"userId": uid, **result})
        except Exception as exc:
            logger.error("Budget check failed for %s: %s", uid, exc)
    return results
