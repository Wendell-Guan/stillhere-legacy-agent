from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from app.core.config import get_settings
from app.models.stillhere import JournalPendingAudio


@dataclass(frozen=True)
class DurableAudioMetadata:
    artifactId: str
    objectPath: str
    generation: str | None
    mimeType: str
    durationMs: int
    sizeBytes: int
    consentVersion: str
    createdAt: datetime


class GoogleAudioStorage:
    def __init__(self, *, bucket_name: str | None = None) -> None:
        settings = get_settings()
        self.bucket_name = bucket_name if bucket_name is not None else settings.stillhere_audio_bucket
        if not self.bucket_name:
            raise RuntimeError("STILLHERE_AUDIO_BUCKET is not configured")

    async def upload_temp_audio(
        self,
        *,
        user_id: str,
        processing_id: str,
        content: bytes,
        mime_type: str,
        duration_ms: int,
        artifact_id: str | None = None,
    ) -> JournalPendingAudio:
        artifact_id = artifact_id or f"audio_{uuid4().hex}"
        object_path = temp_object_path(user_id, processing_id, artifact_id)
        generation = await asyncio.to_thread(self._upload_object, object_path, content, mime_type)
        now = datetime.now(timezone.utc)
        expires_at = now + timedelta(days=get_settings().stillhere_audio_temp_ttl_days)
        return JournalPendingAudio(
            tempArtifactId=artifact_id,
            objectPath=object_path,
            generation=generation,
            mimeType=mime_type,
            durationMs=duration_ms,
            sizeBytes=len(content),
            createdAt=now,
            expiresAt=expires_at,
        )

    async def promote_temp_audio_to_durable(
        self,
        *,
        user_id: str,
        journal_entry_id: str,
        pending_audio: JournalPendingAudio,
        consent_version: str,
    ) -> DurableAudioMetadata:
        artifact_id = pending_audio.tempArtifactId
        durable_path = durable_object_path(user_id, journal_entry_id, artifact_id)
        generation = await asyncio.to_thread(
            self._copy_object,
            pending_audio.objectPath,
            durable_path,
            pending_audio.generation,
        )
        await self.delete_object(pending_audio.objectPath, generation=pending_audio.generation)
        return DurableAudioMetadata(
            artifactId=artifact_id,
            objectPath=durable_path,
            generation=generation,
            mimeType=pending_audio.mimeType,
            durationMs=pending_audio.durationMs,
            sizeBytes=pending_audio.sizeBytes,
            consentVersion=consent_version,
            createdAt=datetime.now(timezone.utc),
        )

    async def delete_object(self, object_path: str, generation: str | None = None) -> None:
        await asyncio.to_thread(self._delete_object, object_path, generation)

    async def delete_objects_for_owner(self, user_id: str) -> int:
        return await asyncio.to_thread(self._delete_prefix, owner_journal_prefix(user_id))

    @property
    def _bucket(self):
        try:
            from google.cloud import storage
        except ImportError as exc:
            raise RuntimeError("google-cloud-storage is not installed") from exc

        return storage.Client().bucket(self.bucket_name)

    def _upload_object(self, object_path: str, content: bytes, mime_type: str) -> str | None:
        blob = self._bucket.blob(object_path)
        blob.upload_from_string(content, content_type=mime_type)
        generation = getattr(blob, "generation", None)
        return str(generation) if generation is not None else None

    def _copy_object(
        self,
        source_path: str,
        destination_path: str,
        source_generation: str | None,
    ) -> str | None:
        bucket = self._bucket
        source_blob = bucket.blob(source_path, generation=int(source_generation) if source_generation else None)
        destination_blob = bucket.copy_blob(source_blob, bucket, destination_path)
        generation = getattr(destination_blob, "generation", None)
        return str(generation) if generation is not None else None

    def _delete_object(self, object_path: str, generation: str | None) -> None:
        blob = self._bucket.blob(object_path, generation=int(generation) if generation else None)
        blob.delete(if_generation_match=int(generation) if generation else None)

    def _delete_prefix(self, prefix: str) -> int:
        bucket = self._bucket
        count = 0
        for blob in bucket.list_blobs(prefix=prefix):
            blob.delete()
            count += 1
        return count


@dataclass
class FakeAudioStorage:
    uploads: list[JournalPendingAudio] = field(default_factory=list)
    deletes: list[tuple[str, str | None]] = field(default_factory=list)
    promotions: list[DurableAudioMetadata] = field(default_factory=list)
    owner_prefix_deletes: list[str] = field(default_factory=list)
    fail_upload: bool = False
    fail_delete: bool = False

    async def upload_temp_audio(
        self,
        *,
        user_id: str,
        processing_id: str,
        content: bytes,
        mime_type: str,
        duration_ms: int,
        artifact_id: str | None = None,
    ) -> JournalPendingAudio:
        if self.fail_upload:
            raise RuntimeError("fake upload failed")
        now = datetime.now(timezone.utc)
        artifact_id = artifact_id or f"audio_{len(self.uploads) + 1}"
        pending = JournalPendingAudio(
            tempArtifactId=artifact_id,
            objectPath=temp_object_path(user_id, processing_id, artifact_id),
            generation=str(100 + len(self.uploads)),
            mimeType=mime_type,
            durationMs=duration_ms,
            sizeBytes=len(content),
            createdAt=now,
            expiresAt=now + timedelta(days=7),
        )
        self.uploads.append(pending)
        return pending

    async def promote_temp_audio_to_durable(
        self,
        *,
        user_id: str,
        journal_entry_id: str,
        pending_audio: JournalPendingAudio,
        consent_version: str,
    ) -> DurableAudioMetadata:
        durable = DurableAudioMetadata(
            artifactId=pending_audio.tempArtifactId,
            objectPath=durable_object_path(user_id, journal_entry_id, pending_audio.tempArtifactId),
            generation=f"durable-{pending_audio.generation}",
            mimeType=pending_audio.mimeType,
            durationMs=pending_audio.durationMs,
            sizeBytes=pending_audio.sizeBytes,
            consentVersion=consent_version,
            createdAt=datetime.now(timezone.utc),
        )
        self.promotions.append(durable)
        await self.delete_object(pending_audio.objectPath, pending_audio.generation)
        return durable

    async def delete_object(self, object_path: str, generation: str | None = None) -> None:
        if self.fail_delete:
            raise RuntimeError("fake delete failed")
        self.deletes.append((object_path, generation))

    async def delete_objects_for_owner(self, user_id: str) -> int:
        self.owner_prefix_deletes.append(owner_journal_prefix(user_id))
        return 1


def build_audio_storage() -> GoogleAudioStorage:
    return GoogleAudioStorage()


def temp_object_path(user_id: str, processing_id: str, artifact_id: str) -> str:
    return f"owners/{user_id}/journal/tmp/{processing_id}/{artifact_id}.webm"


def durable_object_path(user_id: str, journal_entry_id: str, artifact_id: str) -> str:
    return f"owners/{user_id}/journal/audio/{journal_entry_id}/{artifact_id}.webm"


def owner_journal_prefix(user_id: str) -> str:
    return f"owners/{user_id}/journal/"
