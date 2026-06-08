import inspect

import pytest

from app.core.config import get_settings
from app.services.voice.fakes import FakeSpeechToTextProvider, FakeTextToSpeechProvider
from app.services.voice.google_stt import GoogleSpeechToTextProvider
from app.services.voice.types import SynthesisRequest, TranscriptionRequest


@pytest.mark.asyncio
async def test_fake_stt_and_tts_providers_work_without_google_network():
    stt = FakeSpeechToTextProvider(text="Owner wants a calm journal note.")
    result = await stt.transcribe_gcs_audio(
        TranscriptionRequest(
            gcs_uri="gs://bucket/audio.webm",
            mime_type="audio/webm",
            language_codes=["en-US"],
            model="fake",
            timeout_seconds=5,
        )
    )
    tts = FakeTextToSpeechProvider(content=b"voice")
    audio = await tts.synthesize(SynthesisRequest(text="hello"))

    assert result.text == "Owner wants a calm journal note."
    assert result.provider == "fake-stt"
    assert stt.calls[0].gcs_uri == "gs://bucket/audio.webm"
    assert audio.content == b"voice"
    assert audio.provider == "fake-tts"


def test_google_stt_provider_fails_closed_when_config_missing(monkeypatch):
    monkeypatch.delenv("GOOGLE_CLOUD_PROJECT", raising=False)
    monkeypatch.delenv("STILLHERE_SPEECH_RECOGNIZER", raising=False)
    get_settings.cache_clear()

    with pytest.raises(RuntimeError, match="Google Speech-to-Text is not configured"):
        GoogleSpeechToTextProvider()


def test_google_stt_module_uses_batch_recognize_inline_output():
    from app.services.voice import google_stt

    source = inspect.getsource(google_stt)

    assert "SpeechClient" in source
    assert "batch_recognize" in source
    assert "BatchRecognizeFileMetadata" in source
    assert "InlineOutputConfig" in source
