from __future__ import annotations

import asyncio
import logging
import warnings
from typing import Any

from app.core.config import get_settings
from app.services.voice.types import TranscriptionRequest, TranscriptionResult

logger = logging.getLogger("app.services.voice.google_stt")

# v2 sync recognize inline content limit (10 MiB)
_SYNC_RECOGNIZE_MAX_BYTES = 10 * 1024 * 1024


class GoogleSpeechToTextProvider:
    provider_name = "google-stt-v2"

    def __init__(
        self,
        *,
        project_id: str | None = None,
        location: str | None = None,
        recognizer: str | None = None,
        model: str | None = None,
    ) -> None:
        settings = get_settings()
        self.project_id = project_id if project_id is not None else settings.google_cloud_project
        self.location = location if location is not None else settings.stillhere_speech_location
        self.recognizer = recognizer if recognizer is not None else settings.stillhere_speech_recognizer
        self.model = model if model is not None else settings.stillhere_speech_model
        if not self.project_id or not self.location or not self.recognizer:
            raise RuntimeError("Google Speech-to-Text is not configured")

    async def transcribe_gcs_audio(self, request: TranscriptionRequest) -> TranscriptionResult:
        if request.content is not None and len(request.content) <= _SYNC_RECOGNIZE_MAX_BYTES:
            try:
                result = await asyncio.to_thread(self._sync_recognize, request)
                logger.info(
                    "google_stt path=sync gcs_uri=%s content_bytes=%s",
                    request.gcs_uri,
                    len(request.content),
                )
                return result
            except Exception as exc:
                logger.warning(
                    "google_stt sync_recognize failed, falling back to batch_recognize: %s",
                    exc,
                )
        result = await asyncio.to_thread(self._batch_recognize, request)
        logger.info("google_stt path=batch_fallback gcs_uri=%s", request.gcs_uri)
        return result

    def _sync_recognize(self, request: TranscriptionRequest) -> TranscriptionResult:
        try:
            from google.cloud.speech_v2 import SpeechClient
            from google.cloud.speech_v2.types import cloud_speech
        except ImportError as exc:
            raise RuntimeError("google-cloud-speech is not installed") from exc

        client = SpeechClient()
        recognizer_name = (
            f"projects/{self.project_id}/locations/{self.location}/recognizers/{self.recognizer}"
        )
        config = cloud_speech.RecognitionConfig(
            auto_decoding_config=cloud_speech.AutoDetectDecodingConfig(),
            language_codes=request.language_codes,
            model=request.model or self.model,
        )
        response = client.recognize(
            request=cloud_speech.RecognizeRequest(
                recognizer=recognizer_name,
                config=config,
                content=request.content,
            )
        )
        text = _extract_sync_text(response)
        return TranscriptionResult(
            text=text,
            provider=self.provider_name,
            model=request.model or self.model,
            language_code=request.language_codes[0] if request.language_codes else None,
        )

    def _batch_recognize(self, request: TranscriptionRequest) -> TranscriptionResult:
        try:
            from google.cloud.speech_v2 import SpeechClient
            from google.cloud.speech_v2.types import cloud_speech
        except ImportError as exc:
            raise RuntimeError("google-cloud-speech is not installed") from exc

        client = SpeechClient()
        recognizer_name = (
            f"projects/{self.project_id}/locations/{self.location}/recognizers/{self.recognizer}"
        )
        config = cloud_speech.RecognitionConfig(
            auto_decoding_config=cloud_speech.AutoDetectDecodingConfig(),
            language_codes=request.language_codes,
            model=request.model or self.model,
        )
        file_metadata = cloud_speech.BatchRecognizeFileMetadata(uri=request.gcs_uri)
        inline_output = cloud_speech.InlineOutputConfig()
        output_config = cloud_speech.RecognitionOutputConfig(inline_response_config=inline_output)
        operation = client.batch_recognize(
            request=cloud_speech.BatchRecognizeRequest(
                recognizer=recognizer_name,
                config=config,
                files=[file_metadata],
                recognition_output_config=output_config,
            )
        )
        response = operation.result(timeout=request.timeout_seconds)
        text = _extract_inline_text(response)
        return TranscriptionResult(
            text=text,
            provider=self.provider_name,
            model=request.model or self.model,
            language_code=request.language_codes[0] if request.language_codes else None,
        )


def _extract_sync_text(response: Any) -> str:
    """Extract transcript text from a sync RecognizeResponse (flat results list)."""
    chunks: list[str] = []
    for result in getattr(response, "results", []) or []:
        for alternative in getattr(result, "alternatives", []) or []:
            transcript = getattr(alternative, "transcript", "")
            if transcript:
                chunks.append(str(transcript))
                break
    return "\n".join(chunk.strip() for chunk in chunks if chunk.strip())


def _extract_inline_text(response: Any) -> str:
    chunks: list[str] = []
    results = getattr(response, "results", {}) or {}
    for file_result in results.values():
        transcript = getattr(file_result, "transcript", None)
        if transcript is None:
            inline_result = getattr(file_result, "inline_result", None)
            transcript = getattr(inline_result, "transcript", None)
        if isinstance(transcript, str):
            chunks.append(transcript)
            continue
        for result in getattr(transcript, "results", []) or []:
            for alternative in getattr(result, "alternatives", []) or []:
                if getattr(alternative, "transcript", ""):
                    chunks.append(str(alternative.transcript))
                    break
    return "\n".join(chunk.strip() for chunk in chunks if chunk.strip())
