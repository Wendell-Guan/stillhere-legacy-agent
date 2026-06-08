from __future__ import annotations

import asyncio

from app.services.voice.types import SynthesizedAudio, SynthesisRequest


class GoogleTextToSpeechProvider:
    provider_name = "google-tts"

    async def synthesize(self, request: SynthesisRequest) -> SynthesizedAudio:
        return await asyncio.to_thread(self._synthesize_blocking, request)

    def _synthesize_blocking(self, request: SynthesisRequest) -> SynthesizedAudio:
        try:
            from google.cloud import texttospeech
        except ImportError as exc:
            raise RuntimeError("google-cloud-texttospeech is not installed") from exc

        client = texttospeech.TextToSpeechClient()
        synthesis_input = texttospeech.SynthesisInput(text=request.text)
        voice = texttospeech.VoiceSelectionParams(
            language_code=request.language_code,
            name=request.voice_name,
        )
        encoding = getattr(texttospeech.AudioEncoding, request.audio_encoding)
        audio_config = texttospeech.AudioConfig(audio_encoding=encoding)
        response = client.synthesize_speech(
            input=synthesis_input,
            voice=voice,
            audio_config=audio_config,
        )
        return SynthesizedAudio(
            content=bytes(response.audio_content),
            mime_type="audio/mpeg" if request.audio_encoding == "MP3" else "audio/wav",
            provider=self.provider_name,
            model=request.voice_name or request.language_code,
        )
