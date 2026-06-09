from __future__ import annotations

from dataclasses import dataclass, field
from typing import Protocol


@dataclass(frozen=True)
class TranscriptionRequest:
    gcs_uri: str
    mime_type: str
    language_codes: list[str]
    model: str
    timeout_seconds: int
    content: bytes | None = None


@dataclass(frozen=True)
class TranscriptionResult:
    text: str
    provider: str
    model: str
    language_code: str | None = None
    confidence: float | None = None
    metadata: dict[str, str] = field(default_factory=dict)


@dataclass(frozen=True)
class SynthesisRequest:
    text: str
    voice_name: str | None = None
    language_code: str = "en-US"
    audio_encoding: str = "MP3"


@dataclass(frozen=True)
class SynthesizedAudio:
    content: bytes
    mime_type: str
    provider: str
    model: str


class SpeechToTextProvider(Protocol):
    provider_name: str
    model: str

    async def transcribe_gcs_audio(self, request: TranscriptionRequest) -> TranscriptionResult:
        ...


class TextToSpeechProvider(Protocol):
    provider_name: str

    async def synthesize(self, request: SynthesisRequest) -> SynthesizedAudio:
        ...
