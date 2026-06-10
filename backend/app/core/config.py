from functools import lru_cache
from pathlib import Path
import os

from dotenv import load_dotenv
from pydantic import BaseModel, Field


PROJECT_ROOT = Path(__file__).resolve().parents[3]
load_dotenv(PROJECT_ROOT / ".env")

# Map StillHere-specific environment variables to standard Google Cloud/GenAI variables
# inside the Python backend process only, so they don't leak to the external shell/CLI.
if os.getenv("STILLHERE_GOOGLE_CLOUD_PROJECT"):
    os.environ["GOOGLE_CLOUD_PROJECT"] = os.getenv("STILLHERE_GOOGLE_CLOUD_PROJECT")
if os.getenv("STILLHERE_GOOGLE_CLOUD_LOCATION"):
    os.environ["GOOGLE_CLOUD_LOCATION"] = os.getenv("STILLHERE_GOOGLE_CLOUD_LOCATION")
if os.getenv("STILLHERE_GOOGLE_GENAI_USE_VERTEXAI"):
    os.environ["GOOGLE_GENAI_USE_VERTEXAI"] = os.getenv("STILLHERE_GOOGLE_GENAI_USE_VERTEXAI")



def _csv_env(name: str, default: str) -> list[str]:
    raw = os.getenv(name, default)
    return [item.strip() for item in raw.split(",") if item.strip()]


class Settings(BaseModel):
    app_env: str = Field(default_factory=lambda: os.getenv("APP_ENV", "development"))
    mongodb_uri: str = Field(default_factory=lambda: os.getenv("MONGODB_URI", ""))
    mongodb_db: str = Field(default_factory=lambda: os.getenv("MONGODB_DB", "stillhere"))
    firebase_project_id: str = Field(default_factory=lambda: os.getenv("FIREBASE_PROJECT_ID", ""))
    actor_token_secret: str = Field(default_factory=lambda: os.getenv("ACTOR_TOKEN_SECRET", ""))
    service_job_secret: str = Field(default_factory=lambda: os.getenv("SERVICE_JOB_SECRET", ""))
    gemini_api_key: str = Field(default_factory=lambda: os.getenv("GEMINI_API_KEY", ""))
    stillhere_gemini_model: str = Field(
        default_factory=lambda: os.getenv("STILLHERE_GEMINI_MODEL", "gemini-3.5-flash")
    )
    stillhere_embedding_model: str = Field(
        default_factory=lambda: os.getenv("STILLHERE_EMBEDDING_MODEL", "gemini-embedding-2")
    )
    stillhere_ai_prompt_version: str = Field(
        default_factory=lambda: os.getenv("STILLHERE_AI_PROMPT_VERSION", "phase03.v1")
    )
    stillhere_redaction_policy_version: str = Field(
        default_factory=lambda: os.getenv("STILLHERE_REDACTION_POLICY_VERSION", "redaction.v1")
    )
    stillhere_vector_search_index: str = Field(
        default_factory=lambda: os.getenv("STILLHERE_VECTOR_SEARCH_INDEX", "stillhere_memory_vector_v1")
    )
    google_cloud_project: str = Field(default_factory=lambda: os.getenv("GOOGLE_CLOUD_PROJECT", ""))
    stillhere_speech_location: str = Field(
        default_factory=lambda: os.getenv("STILLHERE_SPEECH_LOCATION", "global")
    )
    stillhere_speech_recognizer: str = Field(
        default_factory=lambda: os.getenv("STILLHERE_SPEECH_RECOGNIZER", "")
    )
    stillhere_speech_model: str = Field(
        default_factory=lambda: os.getenv("STILLHERE_SPEECH_MODEL", "latest_long")
    )
    stillhere_speech_language_codes: list[str] = Field(
        default_factory=lambda: _csv_env("STILLHERE_SPEECH_LANGUAGE_CODES", "en-US")
    )
    stillhere_audio_bucket: str = Field(default_factory=lambda: os.getenv("STILLHERE_AUDIO_BUCKET", ""))
    stillhere_audio_temp_ttl_days: int = Field(
        default_factory=lambda: int(os.getenv("STILLHERE_AUDIO_TEMP_TTL_DAYS", "7"))
    )
    stillhere_voice_consent_version: str = Field(
        default_factory=lambda: os.getenv("STILLHERE_VOICE_CONSENT_VERSION", "voice-consent.v1")
    )
    journal_max_recording_seconds: int = Field(
        default_factory=lambda: int(os.getenv("JOURNAL_MAX_RECORDING_SECONDS", "600"))
    )
    journal_max_upload_bytes: int = Field(
        default_factory=lambda: int(os.getenv("JOURNAL_MAX_UPLOAD_BYTES", str(25 * 1024 * 1024)))
    )
    journal_stt_timeout_seconds: int = Field(
        default_factory=lambda: int(os.getenv("JOURNAL_STT_TIMEOUT_SECONDS", "120"))
    )
    journal_ai_model: str = Field(default_factory=lambda: os.getenv("JOURNAL_AI_MODEL", "gemini-3-flash-preview"))
    journal_ai_prompt_version: str = Field(
        default_factory=lambda: os.getenv("JOURNAL_AI_PROMPT_VERSION", "journal_semantic_formatter_v1")
    )
    journal_ai_max_output_tokens: int = Field(
        default_factory=lambda: int(os.getenv("JOURNAL_AI_MAX_OUTPUT_TOKENS", "2048"))
    )
    # Thinking token budget for the journal draft agent. Gemini 3 models think by
    # default and charge thinking against max_output_tokens, which truncates the
    # structured JSON output. 0 disables thinking for this deterministic formatting
    # task; set -1 for dynamic thinking (and raise max_output_tokens accordingly).
    journal_ai_thinking_budget: int = Field(
        default_factory=lambda: int(os.getenv("JOURNAL_AI_THINKING_BUDGET", "0"))
    )
    admin_uids: list[str] = Field(
        default_factory=lambda: _csv_env("ADMIN_UIDS", "")
    )
    cors_origins: list[str] = Field(
      default_factory=lambda: _csv_env(
          "CORS_ORIGINS",
          "http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://127.0.0.1:3001",
      )
    )
    vapi_api_key: str = Field(default_factory=lambda: os.getenv("VAPI_API_KEY", ""))
    vapi_phone_number_id: str = Field(default_factory=lambda: os.getenv("VAPI_PHONE_NUMBER_ID", ""))
    vapi_assistant_id: str = Field(default_factory=lambda: os.getenv("VAPI_ASSISTANT_ID", ""))
    vapi_webhook_secret: str = Field(default_factory=lambda: os.getenv("VAPI_WEBHOOK_SECRET", ""))
    # Public base URL of this backend, used for the Vapi custom-LLM callback
    # (e.g. an ngrok/Cloud Run URL). Required to place escalation calls.
    public_base_url: str = Field(default_factory=lambda: os.getenv("PUBLIC_BASE_URL", ""))
    resend_api_key: str = Field(default_factory=lambda: os.getenv("RESEND_API_KEY", ""))
    resend_from_email: str = Field(default_factory=lambda: os.getenv("RESEND_FROM_EMAIL", "StillHere <onboarding@resend.dev>"))

    @property
    def is_mongo_configured(self) -> bool:
        return bool(self.mongodb_uri and "<replace-with-database-password>" not in self.mongodb_uri)


@lru_cache
def get_settings() -> Settings:
    return Settings()

