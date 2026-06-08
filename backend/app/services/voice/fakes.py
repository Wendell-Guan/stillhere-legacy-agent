from __future__ import annotations

from dataclasses import dataclass, field

from app.services.voice.types import (
    SynthesizedAudio,
    SynthesisRequest,
    TranscriptionRequest,
    TranscriptionResult,
)


@dataclass
class FakeSpeechToTextProvider:
    text: str = "Synthetic journal transcript."
    provider_name: str = "fake-stt"
    model: str = "fake-stt-model"
    calls: list[TranscriptionRequest] = field(default_factory=list)

    async def transcribe_gcs_audio(self, request: TranscriptionRequest) -> TranscriptionResult:
        self.calls.append(request)
        return TranscriptionResult(
            text=self.text,
            provider=self.provider_name,
            model=self.model,
            language_code=request.language_codes[0] if request.language_codes else None,
        )


@dataclass
class FakeTextToSpeechProvider:
    content: bytes = b"fake-audio"
    provider_name: str = "fake-tts"
    calls: list[SynthesisRequest] = field(default_factory=list)

    async def synthesize(self, request: SynthesisRequest) -> SynthesizedAudio:
        self.calls.append(request)
        return SynthesizedAudio(
            content=self.content,
            mime_type="audio/mpeg",
            provider=self.provider_name,
            model=request.voice_name or "fake-tts-model",
        )
