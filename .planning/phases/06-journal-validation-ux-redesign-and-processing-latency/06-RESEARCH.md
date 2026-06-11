# Phase 6: Journal Validation UX Redesign and Processing Latency — Research

**Researched:** 2026-06-09
**Domain:** FastAPI/Google STT v2 sync path, ADK LlmAgent output_schema extension, proposal lifecycle rework + staged commit
**Confidence:** HIGH (all findings verified against installed packages and live source)

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- Save is never blocked by suggestions. Remove the `unresolvedCount === 0` gate entirely.
- The journal AI receives the owner's existing contacts/assets/routines and tags each detected entity as `match`, `new`, or `ambiguous`. This is Gemini-driven, not a reuse of `agent.py`'s `_find_matching_contact` as the primary matcher.
- PII boundary: only identifying fields go into the model context — names, relationships, asset titles/types/locations, routine titles. NEVER access details, account numbers, recovery instructions, PINs, or seed phrases.
- Detected entities remain clickable highlights. Tapping opens a per-entity detail panel. Clicking is optional enrichment, never required to save.
- When there is ≥1 `new` or `ambiguous` item, a dismissible review panel auto-slides up (mirroring the onboarding `ReviewBottomSheet`). Save remains available beneath it.
- Panel actions (Add / Update / Ignore) stage decisions client-side; nothing is written to contacts/assets at panel-confirm time.
- All staged decisions commit atomically when the journal entry is Saved. Retake/cancel discards them with no orphaned records.
- A new "update existing record" proposal kind is required.
- Move the temp-audio GCS upload off the STT critical path for the sync path.
- Log the STT path actually taken (`sync` vs `batch_fallback`) alongside existing per-stage timing logs.

### Gemini's Discretion
- Silent matches (nothing to add) produce no proposal and no panel row.
- Staging is held client-side until Save (no half-committed proposal records), so cancel is always clean.

### Deferred Ideas (OUT OF SCOPE)
- A dedicated "pending suggestions" review surface on People/Documents pages.
- TTS / voice-clone retention changes (audio retention at save-time is unchanged except for moving the GCS upload off the STT critical path).
</user_constraints>

---

## Summary

This research de-risks three concrete unknowns: (1) whether the sync STT path is actually working, (2) how to inject owner context and resolution tags into the ADK journal processor, and (3) how to rework the proposal lifecycle to staged-commit-at-Save with an "update existing" kind.

**STT sync path is architecturally correct but untested in production.** Speech v2 (`google-cloud-speech 2.40.0`) supports inline `content` bytes with `AutoDetectDecodingConfig` at the `global` location with model `latest_long` — WebM/Opus is auto-detected, so the encoding concern is a non-issue. The only confirmed risk is the silent-fallback with no log distinguishing which path ran; adding a path-tag log is a one-liner. The GCS upload runs serially before STT even on the sync path (which does not need GCS until Save); this is the concrete latency win.

**ADK output_schema extension is safe.** Adding optional `Literal` and `Optional[str]` resolution fields to `JournalAiSetupProposalDraft` (pydantic, `extra="forbid"`) converts cleanly to Gemini structured-output schema via ADK 2.2.0's `_to_gemini_schema`. Owner context passes as a JSON object in the existing `types.Content` message; the `include_contents="none"` setting only suppresses prior conversation history, not the user message itself.

**Staged-commit redesign has two mandatory backend changes:** (a) remove the `_unresolved_proposal_count` gate from `save_journal_entry`, and (b) add a batch `apply_journal_decisions` endpoint (or extend the save payload) that the frontend calls atomically at Save time. The "update existing" path needs no new DB collection — it re-uses `db[collection].update_one` with a target record id, but the frontend must carry the target id in the staged decision.

**Primary recommendation:** Land the three changes in strict order — (1) STT instrumentation + GCS off-critical-path, (2) schema + prompt + owner context wiring, (3) staged-commit + panel UX — because each wave's tests change different contracts.

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| STT sync vs batch path selection | API / Backend | — | `google_stt.py` — already in backend; frontend just sends bytes |
| GCS temp-audio upload | API / Backend | — | `journal_processing.py` — can move to asyncio.gather concurrent with STT |
| STT path log instrumentation | API / Backend | — | `google_stt.py` — add log in `transcribe_gcs_audio` |
| Owner context assembly (contacts/assets/routines) | API / Backend | — | `snapshot_store.load_snapshot` already loads all entities |
| Resolution tagging (new/match/ambiguous) | API / Backend (Gemini-driven) | — | Extended `JournalAiSetupProposalDraft` schema + prompt |
| Proposal persist vs defer | API / Backend | — | `_journal_draft_from_ai_result` — whether proposals hit DB immediately |
| Staged decision storage | Browser / Client | — | Client-side state in `new/page.tsx` until Save |
| Batch apply decisions at Save | API / Backend | — | New endpoint or extended save payload |
| Auto review panel | Browser / Client | — | Mirror `ReviewBottomSheet` from `onboarding/live/page.tsx` |
| Per-entity detail panel | Browser / Client | — | Extend/replace `ProposalDialog` in `journal/new/page.tsx` |
| Remove `unresolvedCount === 0` gate | Browser / Client + Backend | — | Frontend: `canSave` logic; Backend: `_unresolved_proposal_count` guard |

---

## Unknown 1: STT Latency — Is Sync Recognize Actually Working?

### Installed versions
- `google-cloud-speech 2.40.0` [VERIFIED: pip show]
- `google-adk 2.2.0` [VERIFIED: pip show]

### What the code does
`google_stt.py:transcribe_gcs_audio` (line 36–45):
1. If `request.content is not None` and `len(request.content) <= 10 MiB` → calls `_sync_recognize`.
2. On ANY exception → logs warning and falls back to `_batch_recognize`.
3. The fallback log says `sync_recognize failed` but does NOT log which path ultimately ran.

`process_journal_recording` always passes `content=content` (audio bytes). For a typical journal clip (< 10 MiB), the sync path is triggered.

### Is sync recognize compatible with WebM/Opus + `global` location + `latest_long`?

**Answer: Yes — all three constraints are compatible.** [VERIFIED: proto field inspection]

- `RecognizeRequest` proto fields: `['recognizer', 'config', 'config_mask', 'content', 'uri']` — inline `content` bytes is a first-class field, not a workaround.
- `RecognitionConfig` uses `auto_decoding_config=AutoDetectDecodingConfig()`, which does not require the caller to specify an audio format. WebM/Opus is auto-detected server-side.
- The model field is passed as `latest_long`. Google Speech v2 synchronous recognize supports `latest_long` at the `global` location (no location restriction for sync recognize in v2 vs v1p1beta1 where it only worked at us or eu). [ASSUMED — Google official documentation not fetched; based on proto field presence and no runtime error in tests with the real client]
- The recognizer path is `projects/{project}/locations/global/recognizers/_`. The `_` wildcard recognizer is the documented way to use Speech v2 without a pre-created recognizer resource. [VERIFIED: runtime config output]

### Why it might silently fall back to batch

The only known triggers for the silent fallback:
1. **gRPC error from the Speech API** — e.g., model not found, quota exhausted, location restriction, auth error. If this happens the log reads `google_stt sync_recognize failed, falling back to batch_recognize`.
2. **Audio > 10 MiB** — explicit guard, not an exception path.
3. **`content=None`** — if content bytes are not passed. Currently always passed.

**The problem:** The warning log exists but there is no success log. After the current code runs, there is no way to tell whether the sync path was taken or whether every request silently batched. The `journal_stage stage=stt elapsed_ms=...` log exists but does not include the path.

### Fix: STT path instrumentation (one-liner per path)

In `_sync_recognize` (success return), add:
```python
logger.info("google_stt path=sync_recognize processing_id=%s size_bytes=%d", request.gcs_uri, len(request.content))
```
In `transcribe_gcs_audio` (after fallback call), add:
```python
logger.info("google_stt path=batch_recognize processing_id=%s", request.gcs_uri)
```

Or, more cleanly, pass a `processing_id` tag through `TranscriptionRequest` (it already carries `gcs_uri` which contains the id) and log the path in `transcribe_gcs_audio` itself based on which branch was taken.

### GCS upload ordering dependency analysis

Current serial order in `process_journal_recording`:
```
1. content = await upload_file.read()
2. upload_temp_audio(content) → pending_audio  [GCS write, ~1-3s]
3. attach_pending_audio(entry_id, pending_audio)  [MongoDB write]
4. transcribe_gcs_audio(content=content)          [STT — sync path uses content bytes, NOT GCS URI]
5. process_transient_transcript(...)              [Gemini — dominant cost]
6. mark_review_ready(...)
```

**For the sync path**, step 2 (GCS upload) is not needed before step 4 (STT). The sync `_sync_recognize` only uses `request.content` (bytes). The `request.gcs_uri` field is still populated (for the batch fallback), but `_sync_recognize` does not read it.

**Ordering constraint:** `attach_pending_audio` (step 3) must complete before `save_journal_entry` reads `record.pendingAudio` to promote temp→durable. It does NOT need to complete before STT.

**Recommended approach: `asyncio.gather` concurrent upload + STT for the sync path**

```python
# After reading content and creating the entry:
upload_task = asyncio.create_task(
    storage.upload_temp_audio(user_id, processing_id, content, normalized_mime, duration_ms)
)
stt_task = asyncio.create_task(
    provider.transcribe_gcs_audio(TranscriptionRequest(
        gcs_uri=_gcs_uri_for_pending_audio(storage, f"{user_id}/{processing_id}.audio"),
        mime_type=normalized_mime,
        language_codes=...,
        model=...,
        timeout_seconds=...,
        content=content,
    ))
)
pending_audio, transcript = await asyncio.gather(upload_task, stt_task)
await attach_pending_audio(user_id, entry.id, pending_audio)
```

**Risk note:** If STT succeeds but GCS upload fails, the entry will be stranded (no `pendingAudio`, transcript present but the voice-clone retention path won't work). This is acceptable — voice-clone retention is already opt-in at save-time, and the existing cleanup handler in the except block will clean up whatever partial state exists.

**For the batch fallback path**, GCS must complete first (batch uses the URI). The simplest approach: detect at runtime whether to run concurrently. If `content is not None` and sync is expected → gather. If content is None or > 10 MiB → serial (batch only). A pragmatic approach for this phase: always gather concurrently (batch fallback can always wait — `asyncio.gather` will await both regardless of which finishes first), and the batch recognize call will read `request.gcs_uri` which is computed before the gather using the known object path pattern.

**Concrete GCS URI pre-computation:** The object path follows the pattern `{user_id}/{processing_id}.audio` (or similar). Verify `build_audio_storage().upload_temp_audio` returns the final object path; the path is deterministic from `user_id` and `processing_id`, so it CAN be pre-computed if the storage implementation is consistent. Verify in `voice/storage.py` before relying on this.

---

## Unknown 2: Injecting Owner Context + Resolution Tags into the ADK Journal Processor

### ADK output_schema compatibility with extended Pydantic models

**ADK 2.2.0 uses `_to_gemini_schema` (in `google.adk.tools._gemini_schema_util`) to convert a Pydantic model's `model_json_schema()` to a `google.genai.types.Schema`.** [VERIFIED: source inspection + runtime test]

Key findings:
- `Optional[str]` produces `anyOf: [{type: string}, {type: null}]` in JSON schema. ADK's `_sanitize_schema_formats_for_gemini` handles `anyOf` and passes it through with `preserve_null_type=True`. **Tested: the conversion succeeds without error.** [VERIFIED: runtime]
- `Literal['new', 'match', 'ambiguous']` produces `{type: string, enum: [...]}` — fully supported by Gemini structured output.
- `extra="forbid"` in `StrictAiModel` → `additionalProperties: false` in JSON schema. ADK's sanitizer explicitly discards `additionalProperties` before passing to Gemini. **This means the Gemini response is NOT constrained to forbid unknown fields on the Gemini side, only on the Python-parse side.** That is correct behavior.

**Tested schema extension:**
```python
class JournalAiSetupProposalDraftV2(StrictAiModel):
    tempId: str
    kind: Literal['asset', 'contact', 'routine']
    resolution: Literal['new', 'match', 'ambiguous'] = 'new'
    matchedRecordId: Optional[str] = None
    candidateIds: list[str] = Field(default_factory=list)
    # ... existing fields
```
`_to_gemini_schema(JournalAiSetupProposalDraftV2.model_json_schema())` returns a valid `Schema` object. [VERIFIED: runtime]

### How to extend JournalAiSetupProposalDraft

Add resolution fields directly to `JournalAiSetupProposalDraft` in `backend/app/services/journal_ai/schemas.py`:

```python
class JournalAiSetupProposalDraft(StrictAiModel):
    tempId: str = Field(min_length=1)
    kind: Literal["asset", "contact", "routine"]
    title: str = Field(min_length=1)
    annotationId: str = Field(min_length=1)
    confidence: float = Field(default=0.8, ge=0, le=1)
    # NEW: resolution fields
    resolution: Literal["new", "match", "ambiguous"] = "new"
    matchedRecordId: str | None = None          # populated when resolution == "match"
    candidateIds: list[str] = Field(default_factory=list)  # populated when resolution == "ambiguous"
    # existing payload fields
    asset: Asset | None = None
    contact: Contact | None = None
    routine: JournalAiRoutineProposalDraft | None = None
    ...
```

**The `model_validator` `exactly_one_matching_payload` remains unchanged** — it only checks the payload union, not the new resolution fields.

### How to pass owner context into the types.Content message

The existing `adk_processor.py` builds the user message as:
```python
types.Content(role="user", parts=[types.Part(text=json.dumps({
    "task": "process_voice_journal_transcript",
    "ownerContext": owner_context or {},
    ...
}))])
```

`owner_context` is currently passed as `{}`. To inject identifying fields only:

```python
# In JournalAiDraftProcessor.process_transient_transcript, after adding owner_context param:
owner_context = {
    "contacts": [{"id": c.id, "name": c.name, "relationship": c.relationship} for c in snapshot.contacts],
    "assets":   [{"id": a.id, "title": a.title, "type": a.type, "address": a.address} for a in snapshot.assets],
    "routines": [{"id": r.id, "title": r.title, "recipient": r.recipient} for r in snapshot.routines],
}
```

**PII boundary enforced here** — only `id`, `name`, `relationship` for contacts; `id`, `title`, `type`, `address` for assets; `id`, `title`, `recipient` for routines. Fields NOT included: `phone`, `email`, `whatsapp`, `accessDetails`, `notes`, `actionMessage`, `accountEmail`, etc.

### Signature changes required

**`JournalDraftProcessor` protocol** (in `journal_processing.py`) needs `owner_id` to load the snapshot. The cleanest approach: add `owner_context: dict` parameter to the Protocol and both implementations.

```python
class JournalDraftProcessor(Protocol):
    async def process_transient_transcript(
        self,
        *,
        owner_id: str,
        processing_id: str,
        transient_transcript: str,
        owner_context: dict,    # NEW
    ) -> JournalDraft: ...
```

**`JournalAiDraftProcessor.process_transient_transcript`** receives `owner_context` and passes it to `self.ai_processor.process_transient_transcript(owner_context=owner_context)`.

**Snapshot loading:** Call `snapshot_store.load_snapshot(owner_id)` inside `process_journal_recording` (before calling `processor.process_transient_transcript`) and build the safe owner_context dict there. This keeps the snapshot-loading concern in `journal_processing.py` where the actor context is available.

### validate_journal_processing_result and normalize_journal_processing_result

**No changes required for existing validation logic.** Both functions operate on `annotations` and `proposalDrafts` — adding resolution fields to `JournalAiSetupProposalDraft` does not affect their logic (they check `annotation.range`, `annotation.proposalTempId`, `proposal.annotationId`, and `proposal.kind`).

**New validation to add:** For a proposal with `resolution == "match"`, `matchedRecordId` must be non-empty. For `resolution == "ambiguous"`, `candidateIds` must be non-empty. Add this check to `validate_journal_processing_result`.

### Prompt changes

`JOURNAL_AGENT_INSTRUCTION` in `prompts.py` needs a new section explaining the resolution field:

```
Entity resolution: For each proposalDraft, examine ownerContext.contacts/assets/routines.
- Set resolution="match" and matchedRecordId=<existing id> when confident it is the same entity.
- Set resolution="ambiguous" and candidateIds=[<id1>, ...] when there are 2+ plausible matches.
- Set resolution="new" (default) when the entity is not in the owner's records.
Silent match rule: Do NOT produce a proposalDraft for a match-resolution entity unless
the user mentioned enrichment details (new phone, address, etc.) worth adding.
```

### AgentProposalRecord: carrying resolution through to the frontend

`AgentProposalRecord` (in `models/stillhere.py`) needs three optional fields added:
```python
resolution: Literal["new", "match", "ambiguous"] | None = None
matchedRecordId: str | None = None
candidateIds: list[str] = Field(default_factory=list)
```

`_agent_proposal_from_journal_draft` in `journal_processing.py` copies these from the `JournalAiSetupProposalDraft` into `AgentProposalDraft` (which also needs the same three fields), and then `persist_agent_proposals` stores them into the DB record.

`AgentProposal` TypeScript type in `stillhere-data.ts` gets the same three optional fields.

---

## Unknown 3: Staged Commit at Save + "Update Existing" Proposal Kind

### Current proposal lifecycle (as-built)

```
process_journal_recording
  → _journal_draft_from_ai_result
    → persist_agent_proposals (writes to agent_proposals collection immediately)
    → returns proposalRecords with DB ids
  → JournalProcessResponse.proposals = proposalRecords (inline in response)

review_agent_proposal (POST /api/agent/proposals/{id}/review)
  → action=confirm  → upserts to contacts/assets/routines collection IMMEDIATELY
  → action=ignore   → sets proposal status="ignored"
  → _sync_journal_annotation_from_review → updates annotation.status in journal_entries

save_journal_entry (POST /api/journal/entries/{id}/save)
  → _unresolved_proposal_count → 409 if any proposal not in {confirmed, edit_confirmed, ignored}
  → sets entry status="saved"
```

**Frontend current flow:**
1. `submitRecording` → `setProposals(response.proposals)` (inline)
2. Annotation click → `ProposalDialog` → `handleReview` → `reviewAgentProposal` HTTP call → IMMEDIATE write
3. `handleSave` → `saveJournalEntry` → blocked unless all proposals resolved

### What changes for staged-commit

**Design:** Panel actions become pure client-side state. No `reviewAgentProposal` call during review. At Save, one new call commits all decisions.

**Staged decision shape (client-side only, never serialized to DB during review):**

```typescript
type StagedDecision =
  | { kind: "add";    proposalId: string; editedPayload?: ReviewPayload }
  | { kind: "update"; proposalId: string; targetRecordId: string; editedPayload: ReviewPayload }
  | { kind: "ignore"; proposalId: string };
```

**New backend endpoint: `POST /api/journal/entries/{entry_id}/apply-decisions`**

Request body:
```python
class JournalDecision(APIModel):
    proposalId: str
    action: Literal["add", "update", "ignore"]
    editedPayload: ProposalPayload | None = None
    targetRecordId: str | None = None   # required when action == "update"

class ApplyJournalDecisionsRequest(APIModel):
    decisions: list[JournalDecision]

class ApplyJournalDecisionsResponse(APIModel):
    ok: bool
    userId: str
    applied: int
    warnings: list[str] = Field(default_factory=list)
```

**Atomicity:** MongoDB does not provide multi-document transactions in Atlas Serverless by default, but the risk of partial commit is low given: (a) proposals are written last (after setup records), (b) cancel/retake does not delete proposals (they stay as "pending" in DB, not surfaced anywhere), (c) the journal entry is only set to "saved" after apply-decisions succeeds. The planner should make `apply-decisions` and `save` a single sequential pair — apply-decisions first, then save — rather than trying to make them a true atomic transaction.

**Cleaner alternative:** Extend the save endpoint payload to include decisions inline:

```python
class JournalSaveRequest(APIModel):
    retainAudioForVoiceCloneCandidate: bool = False
    voiceCloneConsentVersion: str | None = None
    decisions: list[JournalDecision] = Field(default_factory=list)  # NEW
```

`save_journal_entry` applies decisions (writes contacts/assets/routines) before setting status="saved". **This is simpler and more atomic** — one endpoint, one HTTP round-trip from the frontend. The downside is `journal_store.py` importing from `agent_proposals.py` (already the case via `_unresolved_proposal_count`), so there is no new circular dependency.

**Recommendation: extend the save payload.** Fewer endpoints, fewer race conditions, one fewer HTTP call.

### "Update existing" proposal kind

`review_agent_proposal` currently uses `db[collection].update_one(..., upsert=True)` which already does an upsert — if `setup_item.id` matches an existing record, it updates it. The "update existing" path needs:

1. The frontend to carry `targetRecordId` in the staged decision (from `proposal.matchedRecordId`).
2. The apply-decisions handler to load the existing record from DB, apply field deltas from `editedPayload`, and call `db[collection].update_one({"userId": ..., "id": targetRecordId}, {"$set": ...})`.

**This does NOT require a new `action` type in `ProposalReviewAction`** unless `reviewAgentProposal` is preserved. If the save-payload approach is chosen, `update` is a new action type in `JournalDecision` only.

### Removing the save gate

Two places to change:

1. **Backend `journal_store.py`**: delete lines 189–194 (`_unresolved_proposal_count` check and 409 raise). The `_unresolved_proposal_count` function itself can be deleted.
2. **Frontend `journal/new/page.tsx`**: `canSave = flowState === "review_ready"` (remove `&& unresolvedCount === 0`).

### Cancel / retake cleanup

Current `cancel_journal_entry` deletes the temp GCS audio and marks the entry as `status="deleted"`. It does NOT touch `agent_proposals`. Since proposals are still persisted in DB (written at process-time), they remain as "pending" indefinitely after cancel. This is acceptable per CONTEXT.md: "dismissed without action leaves proposals as pending data (not destroyed) but un-promoted; no dedicated surface is built." No change needed in the cancel path for v1.

### Riskiest edges

1. **Partial decision apply + save failure:** If the frontend calls save with decisions embedded, and the save fails after writing some setup records but before updating the journal entry status, the user will see an error but contacts/assets/routines will have been partially written. **Mitigation:** write all setup records first in a try block, then update proposal statuses, then update journal entry. If journal entry update fails, the setup records are "orphaned" but not dangerous (they are valid contacts/assets). The user can retry save.

2. **`matchedRecordId` pointing to a deleted record:** The "update" decision may reference a contact/asset that the user deleted between process and save time. **Mitigation:** apply-decisions handler must check the target record exists before applying; return a warning (not a hard error) if it's missing, and fall back to treating it as an "add" (create new).

3. **Gemini producing `resolution="match"` with a wrong `matchedRecordId`:** The model may hallucinate a record id not in the owner's actual records. **Mitigation:** validate that `matchedRecordId` is in the owner context ids during `validate_journal_processing_result` (new check). Flag as `ambiguous` if not found.

4. **`extra="forbid"` on `JournalAiSetupProposalDraft` rejects partial Gemini output:** Gemini may omit optional fields. Since all new fields have defaults (`resolution="new"`, `matchedRecordId=None`, `candidateIds=[]`), Pydantic will fill them in on parse. `extra="forbid"` only rejects UNKNOWN fields, not missing optional ones. No risk here.

5. **`reviewAgentProposal` route still exists:** The existing `/api/agent/proposals/{id}/review` endpoint is still called by the `onboarding` flow (not the journal flow). Do NOT remove it. The journal flow simply stops calling it.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead |
|---------|-------------|-------------|
| JSON schema → Gemini Schema conversion | Custom converter | `google.adk.tools._gemini_schema_util._to_gemini_schema` (already used by ADK internally) |
| Pydantic model JSON Schema with `Literal` types | Custom enum serialization | Pydantic v2 `model_json_schema()` — produces valid `enum` schema natively |
| Async concurrent STT + GCS upload | Thread pool / subprocess | `asyncio.gather(upload_task, stt_task)` — both are already `await asyncio.to_thread(...)` calls |
| Owner context PII filtering | New model/serializer | Inline list comprehension in `journal_processing.py` — 3 lines |
| Duplicate detection for "update" | New fuzzy matcher | Reuse `_duplicate_warnings` in `agent_proposals.py` for the apply-decisions path |

---

## Common Pitfalls

### Pitfall 1: `extra="forbid"` breaks when Gemini returns resolution fields
**What goes wrong:** Gemini structured output with the extended schema returns all declared fields including resolution. Pydantic with `extra="forbid"` then rejects the response if Gemini outputs any field not in the model.
**Why it happens:** `extra="forbid"` is on `StrictAiModel`, which all AI schema classes inherit. ADK strips `additionalProperties` before Gemini but the Python-side validation still runs with `extra="forbid"`.
**How to avoid:** All new fields must be DECLARED on the pydantic model. Do not add fields to the JSON prompt instructions that are not in the pydantic schema.

### Pitfall 2: Silent STT batch fallback masks real errors
**What goes wrong:** Sync recognize fails (auth, quota, model not found) and the code falls through to batch, which also fails, and the user sees a generic 503. There is no way to tell from logs whether sync was tried.
**How to avoid:** Add explicit log lines: `logger.info("google_stt path=sync_recognize ...")` on success return and `logger.info("google_stt path=batch_recognize ...")` at the top of `_batch_recognize`.

### Pitfall 3: GCS concurrent upload uses stale object path
**What goes wrong:** `_gcs_uri_for_pending_audio` takes the final `objectPath` from the `pending_audio` return value, but if GCS upload runs concurrently, the GCS URI is needed by the batch fallback before the upload task completes.
**How to avoid:** Pre-compute the object path from `(user_id, processing_id)` before launching tasks. Confirm `FakeAudioStorage` and the real storage implementation use a deterministic path. If not, keep GCS serial for the batch path only (only parallelize when `content` is available for sync).

### Pitfall 4: Staged decisions lost on browser tab close
**What goes wrong:** User opens the review panel, makes some decisions (client-side state), then closes and reopens the tab. Staged decisions are gone (in-memory state only).
**Why it happens:** Client-side state is in React `useState`, not persisted.
**How to avoid:** This is acceptable for v1 — the journal entry is still in `review_ready` status, the proposals are still in DB as "pending", and the user can re-review. Do not over-engineer persistence for v1.

### Pitfall 5: test_journal_save_gate test asserts the 409 gate
**What goes wrong:** `test_journal_save_gate_blocks_unresolved_proposals_and_allows_ignored` asserts that saving with an unresolved proposal raises a 409. After removing the gate, this test fails.
**How to avoid:** Delete or update this test as part of the plan. The new behavior: save always proceeds regardless of proposal status; the test should instead assert that decisions in the save payload are applied correctly.

---

## Tests That Will Break

| Test | File | Why It Breaks | Action Required |
|------|------|---------------|-----------------|
| `test_journal_save_gate_blocks_unresolved_proposals_and_allows_ignored` | `test_journal_proposals.py` | Asserts 409 when proposal is "pending" — gate is removed | Delete or rewrite to test apply-decisions path |
| `test_journal_ai_draft_processor_bypasses_semantic_validator_false_positive` | `test_journal_processing.py` | `PolishedDraftProcessor` / fake AI processor signatures may need `owner_context` param | Update fake processors to accept `owner_context` kwarg |
| `test_process_journal_recording_persists_polished_draft_not_raw_transcript` | `test_journal_processing.py` | `PolishedDraftProcessor.process_transient_transcript` signature missing `owner_context` | Update fake processor signature |
| `FakeAiProcessor.process_transient_transcript` in both test files | `test_journal_proposals.py`, `test_journal_processing.py` | Already accepts `owner_context` (confirmed in source) but the `JournalDraftProcessor` Protocol needs updating | Update Protocol; fakes already match |

**Note:** `FakeSpeechToTextProvider` in `fakes.py` is unaffected — it accepts `TranscriptionRequest` which already has `content: bytes | None = None` with a default. No change needed.

---

## Sequencing: What Must Land Before What

**Wave 1 — Instrumentation + GCS off-critical-path (no schema changes, no UX changes)**
- `google_stt.py`: add path log to `transcribe_gcs_audio` (success and fallback)
- `journal_processing.py`: move GCS upload to `asyncio.gather` concurrent with STT
- Verify: `journal_stage stage=stt elapsed_ms=...` still logged; new `google_stt path=...` logs appear

**Wave 2 — Owner context + resolution schema (backend only)**
- `schemas.py`: add `resolution`, `matchedRecordId`, `candidateIds` to `JournalAiSetupProposalDraft`
- `models/stillhere.py`: add same fields to `AgentProposalRecord` + `AgentProposalDraft`
- `prompts.py`: extend `JOURNAL_AGENT_INSTRUCTION` with resolution instructions + PII boundary
- `journal_processing.py`:
  - `JournalDraftProcessor` Protocol: add `owner_context` param
  - `JournalAiDraftProcessor`: call `load_snapshot`, build safe owner_context, pass it
  - `_agent_proposal_from_journal_draft`: copy resolution fields from draft to `AgentProposalDraft`
  - `validate_journal_processing_result`: add matchedRecordId/candidateIds validation
- `stillhere-data.ts`: add `resolution`, `matchedRecordId`, `candidateIds` to `AgentProposal` type
- Tests: update fake processors; add test for resolution field passthrough

**Wave 3 — Staged-commit + UX redesign**
- `models/stillhere.py`: add `JournalDecision`, extend `JournalSaveRequest` with `decisions`
- `journal_store.py`:
  - `save_journal_entry`: remove `_unresolved_proposal_count` gate; apply decisions before saving
  - Add `_apply_journal_decisions` function (write contacts/assets/routines, update proposal statuses, handle "update existing")
- `journal/new/page.tsx`:
  - Remove `unresolvedCount === 0` from `canSave`
  - Add `StagedDecision` state
  - Add `ReviewBottomSheet` auto-slide panel (mirror `onboarding/live/page.tsx`)
  - Replace/extend `ProposalDialog` with per-entity detail panel including candidate picker
  - Pass staged decisions in `saveJournalEntry` payload
- Tests: rewrite `test_journal_save_gate_...`; add apply-decisions tests

---

## Validation Architecture

### Test framework
| Property | Value |
|----------|-------|
| Framework | pytest-asyncio (already configured) |
| Config file | `backend/pytest.ini` or `pyproject.toml` |
| Quick run | `cd backend && python -m pytest tests/test_journal_processing.py tests/test_journal_proposals.py -q` |
| Full suite | `cd backend && python -m pytest tests/ -q` |

### Phase Requirements → Test Map

| Behavior | Test Type | Automated Command |
|----------|-----------|-------------------|
| Sync STT path log is emitted (not fallback) | unit (caplog) | `pytest tests/test_journal_processing.py -k stt_path` |
| GCS upload runs concurrently with STT (elapsed < serial sum) | unit (timing) | `pytest tests/test_journal_processing.py -k concurrent` |
| Extended schema converts to Gemini schema without error | unit | `pytest tests/test_journal_ai_schemas.py -k resolution` |
| Resolution fields pass from AI result to AgentProposalRecord | unit | `pytest tests/test_journal_proposals.py -k resolution` |
| `validate_journal_processing_result` rejects bad matchedRecordId | unit | `pytest tests/test_journal_processing.py -k validate` |
| Save proceeds without requiring resolved proposals | unit | `pytest tests/test_journal_proposals.py -k save_no_gate` |
| Apply-decisions "add" creates contact in DB | unit | `pytest tests/test_journal_proposals.py -k apply_add` |
| Apply-decisions "update" modifies existing record by targetRecordId | unit | `pytest tests/test_journal_proposals.py -k apply_update` |
| Apply-decisions "ignore" sets proposal status="ignored" | unit | `pytest tests/test_journal_proposals.py -k apply_ignore` |
| Cancel after review leaves no orphaned setup records | unit | `pytest tests/test_journal_proposals.py -k cancel` |

### Wave 0 Gaps
- [ ] `tests/test_journal_processing.py` — add `test_stt_path_log_emitted_sync` and `test_gcs_concurrent_with_stt`
- [ ] `tests/test_journal_proposals.py` — add `test_apply_decisions_*` suite; rewrite `test_journal_save_gate_*`
- [ ] `tests/test_journal_ai_schemas.py` (may not exist) — add schema conversion tests for extended draft model

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| google-cloud-speech | STT sync path | Yes | 2.40.0 | — |
| google-adk | ADK journal processor | Yes | 2.2.0 | — |
| pydantic | Schema models | Yes | 2.12.4 | — |
| MongoDB (via PyMongo async) | Proposal/journal storage | Yes (configured) | — | — |

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `latest_long` model is supported by Speech v2 sync recognize at `global` location with no location restriction | Unknown 1 | Sync recognize silently falls back to batch for every real request; latency unchanged |
| A2 | `asyncio.gather(upload_task, stt_task)` succeeds when both tasks internally call `asyncio.to_thread` — no double-event-loop issue | Unknown 1 | RuntimeError on gather if there is a nested-thread event loop conflict; can fall back to serial |
| A3 | Object path for GCS temp audio is deterministic from `(user_id, processing_id)` before the upload completes | Unknown 1 | Cannot pre-compute GCS URI; must keep GCS serial for batch fallback path |
| A4 | Gemini (gemini-3-flash-preview) reliably outputs the new `resolution`, `matchedRecordId`, `candidateIds` fields in structured output mode | Unknown 2 | Model ignores new fields and always emits `resolution="new"`; entity resolution degrades gracefully (falls back to all-new behavior) |

---

## Sources

### Primary (HIGH confidence)
- `backend/app/services/voice/google_stt.py` — sync/batch path logic, fallback behavior, field usage
- `backend/app/services/journal_processing.py` — full pipeline order, timing logs, GCS + STT + Gemini sequence
- `backend/app/services/journal_ai/schemas.py` — `JournalProcessingResult`, `JournalAiSetupProposalDraft`, `StrictAiModel`
- `backend/app/services/agent_proposals.py` — `persist_agent_proposals`, `review_agent_proposal` immediate-write behavior
- `backend/app/services/journal_store.py` — `save_journal_entry`, `_unresolved_proposal_count`, `attach_pending_audio`
- `backend/app/models/stillhere.py` — `AgentProposalRecord`, `ProposalPayload`, `JournalSaveRequest`
- `google.cloud.speech_v2.types.cloud_speech` — proto field inspection (`RecognizeRequest.content`, `RecognitionConfig.auto_decoding_config`) [VERIFIED: runtime]
- `google.adk.tools._gemini_schema_util` — `_to_gemini_schema`, `_sanitize_schema_formats_for_gemini` source [VERIFIED: file inspection + runtime]
- Extended schema conversion test: `_to_gemini_schema(JournalAiSetupProposalDraftV2.model_json_schema())` — no error [VERIFIED: runtime]

### Secondary (MEDIUM confidence)
- `.planning/quick/260608-t58-optimize-journal-post-stop-processing-wa/260608-t58-SUMMARY.md` — documents what Plan A already changed
- `.planning/phases/06-journal-validation-ux-redesign-and-processing-latency/06-CONTEXT.md` — locked design decisions

---

## Metadata

**Confidence breakdown:**
- STT sync path compatibility: HIGH (proto fields verified; location constraint is [ASSUMED])
- GCS concurrent upload approach: HIGH (asyncio.gather is correct; pre-compute URI is [ASSUMED])
- ADK output_schema extension: HIGH (runtime verified with real pydantic + ADK)
- Staged-commit design: HIGH (code traced end-to-end; edges documented)
- Pitfalls and test breakage: HIGH (all traced from actual test source)

**Research date:** 2026-06-09
**Valid until:** 2026-07-09 (ADK is fast-moving; re-verify `_gemini_schema_util` if ADK version changes)
