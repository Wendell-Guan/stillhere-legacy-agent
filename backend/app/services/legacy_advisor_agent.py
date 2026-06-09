"""Legacy Plan Advisor — Google ADK agent powered by MongoDB MCP Server.

Uses the official MongoDB MCP Server (mongodb-mcp-server npm package) as the
data layer, accessed via the Google ADK MCPToolset. Gemini reads the user's
full legacy plan directly from MongoDB and returns personalized readiness advice.

Architecture:
  FastAPI endpoint
      └─ ADK Runner
            ├─ LlmAgent (Gemini)   ← orchestrates tool calls
            └─ MCPToolset          ← spawns mongodb-mcp-server via stdio
                  └─ MongoDB Atlas ← reads contacts / assets / wishes / bills
"""
from __future__ import annotations

import json
import logging
import os
from typing import Any

from app.core.config import get_settings

logger = logging.getLogger(__name__)

# ── Advisor system prompt ─────────────────────────────────────────────────────

ADVISOR_INSTRUCTION = """You are the StillHere Legacy Plan Advisor. Your job is to
review a user's legacy plan stored in MongoDB and give them warm, practical advice.

You have access to MongoDB tools. The database is called "stillhere". Use the
find tool to read the following collections for the user whose userId is provided:
  - contacts      (fields: name, roles, email, phone)
  - assets        (fields: title, type, status, beneficiaryContactId)
  - wishes        (fields: title, recipientContactId, message, channel)
  - bills_subscriptions (fields: serviceName, status)
  - profile_settings   (fields: checkInFrequencyDays, ownerPhone, emergencyVerifyAfterDays)

After reading the data, provide:
1. A readiness score from 0–100
2. Three specific things the user has done well
3. Three specific gaps or improvements to make
4. One warm, personal closing sentence

Keep the tone warm and human — this is a sensitive topic. Do not use technical
database jargon. Write in second person ("you have…", "consider adding…").
Respond with a JSON object matching this schema exactly:
{
  "score": <number 0-100>,
  "strengths": [<string>, <string>, <string>],
  "gaps": [<string>, <string>, <string>],
  "closing": <string>
}
"""


async def run_legacy_advisor(user_id: str) -> dict[str, Any]:
    """
    Spin up an ADK agent backed by the MongoDB MCP Server and return
    personalised legacy-plan advice for the given user.
    """
    try:
        from google.adk.agents import LlmAgent
        from google.adk.agents.run_config import RunConfig
        from google.adk.runners import Runner
        from google.adk.sessions import InMemorySessionService
        from google.adk.tools.mcp_tool.mcp_toolset import (
            MCPToolset,
            StdioServerParameters,
        )
        from google.genai import types
    except ImportError as exc:
        raise RuntimeError(f"Google ADK / MCP dependencies missing: {exc}") from exc

    settings = get_settings()
    connection_string = settings.mongodb_uri

    # ── Build MCPToolset pointing at the official MongoDB MCP Server ──────────
    mcp_toolset = MCPToolset(
        connection_params=StdioServerParameters(
            command="npx",
            args=["--yes", "mongodb-mcp-server"],
            env={
                **os.environ,
                "MDB_MCP_CONNECTION_STRING": connection_string,
                "MDB_MCP_DATABASE": settings.mongodb_db,
            },
        )
    )

    # ── ADK LlmAgent with MCP tools ───────────────────────────────────────────
    advisor_agent = LlmAgent(
        name="legacy_plan_advisor",
        model=settings.stillhere_gemini_model or "gemini-2.0-flash",
        description="Reads a user's StillHere legacy plan via MongoDB and gives advice.",
        instruction=ADVISOR_INSTRUCTION,
        tools=[mcp_toolset],
    )

    session_service = InMemorySessionService()
    session_id = f"advisor_{user_id}"
    await session_service.create_session(
        app_name="stillhere_advisor",
        user_id=user_id,
        session_id=session_id,
    )

    runner = Runner(
        agent=advisor_agent,
        app_name="stillhere_advisor",
        session_service=session_service,
    )

    prompt = (
        f"Please review the legacy plan for userId = \"{user_id}\" "
        f"stored in the MongoDB database \"{settings.mongodb_db}\". "
        f"Query all relevant collections and return your JSON analysis."
    )
    message = types.Content(
        role="user",
        parts=[types.Part(text=prompt)],
    )

    final_text: str | None = None
    async for event in runner.run_async(
        user_id=user_id,
        session_id=session_id,
        new_message=message,
        run_config=RunConfig(max_llm_calls=12),
    ):
        if event.is_final_response() and event.content and event.content.parts:
            final_text = event.content.parts[0].text
            break

    await mcp_toolset.close()

    if not final_text:
        raise RuntimeError("legacy_advisor_empty_response")

    # Strip markdown fences if present
    clean = final_text.strip()
    if clean.startswith("```"):
        clean = clean.split("\n", 1)[-1].rsplit("```", 1)[0].strip()

    try:
        return json.loads(clean)
    except json.JSONDecodeError:
        # Return raw text wrapped so the API still responds
        return {"score": 0, "strengths": [], "gaps": [], "closing": clean}
