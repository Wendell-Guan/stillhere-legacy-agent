from functools import lru_cache
from pathlib import Path
import os

from dotenv import load_dotenv
from pydantic import BaseModel, Field


PROJECT_ROOT = Path(__file__).resolve().parents[3]
load_dotenv(PROJECT_ROOT / ".env")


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
    cors_origins: list[str] = Field(
      default_factory=lambda: _csv_env("CORS_ORIGINS", "http://localhost:3000")
    )

    @property
    def is_mongo_configured(self) -> bool:
        return bool(self.mongodb_uri and "<replace-with-database-password>" not in self.mongodb_uri)


@lru_cache
def get_settings() -> Settings:
    return Settings()

