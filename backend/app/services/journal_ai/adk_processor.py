from __future__ import annotations

import json
import logging
from typing import Any

from app.core.config import get_settings
from app.services.journal_ai.prompts import JOURNAL_AGENT_INSTRUCTION
from app.services.journal_ai.schemas import JournalProcessingResult

logger = logging.getLogger("app.services.journal_ai.adk_processor")
_OUTPUT_KEY = "journal_processing_result"


class JournalAiProcessor:
    def __init__(self, *, model: str | None = None) -> None:
        self.model = model or get_settings().journal_ai_model

    async def process_transient_transcript(
        self,
        *,
        owner_id: str,
        processing_id: str,
        transient_transcript: str,
        owner_context: dict[str, Any] | None = None,
    ) -> JournalProcessingResult:
        try:
            from google.adk.agents import LlmAgent
            from google.adk.agents.run_config import RunConfig
            from google.adk.runners import Runner
            from google.adk.sessions import InMemorySessionService
            from google.genai import types
        except ImportError as exc:
            raise RuntimeError("Google ADK/Gemini dependencies are not installed") from exc

        settings = get_settings()
        journal_semantic_formatter = LlmAgent(
            name="journal_semantic_formatter",
            model=self.model,
            description="Formats transient voice transcripts into StillHere Journal review drafts.",
            instruction=JOURNAL_AGENT_INSTRUCTION,
            output_schema=JournalProcessingResult,
            output_key=_OUTPUT_KEY,
            include_contents="none",
            generate_content_config=types.GenerateContentConfig(
                temperature=0.1,
                candidate_count=1,
                max_output_tokens=settings.journal_ai_max_output_tokens,
                # Gemini 3 models think by default, and thinking tokens are charged
                # against max_output_tokens. For this structured-formatting task the
                # thinking budget would otherwise starve the JSON output and trip
                # finish_reason=MAX_TOKENS, yielding an empty response. Cap it.
                thinking_config=types.ThinkingConfig(
                    thinking_budget=settings.journal_ai_thinking_budget
                ),
            ),
        )
        session_service = InMemorySessionService()
        await session_service.create_session(
            app_name="stillhere_journal",
            user_id=owner_id,
            session_id=processing_id,
            state={
                "promptVersion": settings.journal_ai_prompt_version,
                "rawTranscriptStored": False,
            },
        )
        runner = Runner(
            agent=journal_semantic_formatter,
            app_name="stillhere_journal",
            session_service=session_service,
        )
        message = types.Content(
            role="user",
            parts=[
                types.Part(
                    text=json.dumps(
                        {
                            "task": "process_voice_journal_transcript",
                            "ownerContext": owner_context or {},
                            "transientTranscript": transient_transcript,
                            "rules": {
                                "rawTranscriptStored": False,
                                "proposalDraftsOnly": True,
                            },
                        },
                        ensure_ascii=False,
                    )
                )
            ],
        )

        final_text: str | None = None
        async for event in runner.run_async(
            user_id=owner_id,
            session_id=processing_id,
            new_message=message,
            run_config=RunConfig(max_llm_calls=1),
        ):
            if event.is_final_response() and event.content and event.content.parts:
                final_text = event.content.parts[0].text

        if final_text:
            return JournalProcessingResult.model_validate_json(final_text)

        session = await session_service.get_session(
            app_name="stillhere_journal",
            user_id=owner_id,
            session_id=processing_id,
        )
        state_value = session.state.get(_OUTPUT_KEY) if session else None
        result = _coerce_journal_processing_result(state_value)
        if result is not None:
            logger.info(
                "journal_ai output recovered from session state processing_id=%s",
                processing_id,
            )
            return result

        raise RuntimeError("journal_ai_empty_response")


def _coerce_journal_processing_result(value: Any) -> JournalProcessingResult | None:
    if value is None:
        return None
    if isinstance(value, JournalProcessingResult):
        return value
    if isinstance(value, str):
        stripped = value.strip()
        if not stripped:
            return None
        return JournalProcessingResult.model_validate_json(stripped)
    if isinstance(value, dict):
        return JournalProcessingResult.model_validate(value)
    return None
