# Phase 04: Implement real Journal system and replace mock Journal placeholders - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-06-08T00:31:48.7480684-04:00
**Phase:** 04-implement-real-journal-system-and-replace-mock-journal-place
**Areas discussed:** Voice Pipeline Depth, Audio And Transcript Retention, Journal Draft And Tags Model, Suggestion Confirmation Path

---

## Voice Pipeline Depth

### Real voice pipeline depth

| Option | Description | Selected |
|--------|-------------|----------|
| STT real, TTS boundary | Implement real Google STT and shared backend voice service; define TTS interface/model/test substitute but no user-visible TTS flow. | ✓ |
| STT + minimal TTS | Add a minimal TTS endpoint or smoke path in addition to real STT. | |
| STT only | Build only Journal STT and defer TTS abstraction. | |

**User's choice:** STT real, TTS boundary.
**Notes:** The user had already clarified that STT/TTS should become shared infrastructure for Journal, onboarding, and future voice-first interactions, with Google preferred.

### Transcription interaction timing

| Option | Description | Selected |
|--------|-------------|----------|
| Stop-after-recording batch transcription | Preserve blind/immersive recording and upload audio after the user stops. | ✓ |
| Visible live transcription | Show transcript as the user speaks. | |
| Background streaming with blind UI | Stream in the background while keeping the UI blind. | |

**User's choice:** Stop-after-recording batch transcription.
**Notes:** This fits the existing `/journal/new` shape and the documented blind Journal experience.

### Google credentials behavior

| Option | Description | Selected |
|--------|-------------|----------|
| Deterministic mock fallback | Use fixed local/test transcript when Google credentials are missing. | |
| Require Google credentials always | Fail if Google credentials are missing. | |
| Browser transcript fallback | Try browser Web Speech API without Google credentials. | |
| Integration requires credentials, unit tests can mock | Real UAT/integration uses Google credentials; unit tests may mock provider boundaries. | ✓ |

**User's choice:** Started with "require Google credentials", then accepted the clarified contract that integration/UAT requires credentials while unit tests can mock.
**Notes:** This resolves the roadmap wording about local mock behavior as unit-test-only substitution, not a product fallback.

### STT and LLM boundary

| Option | Description | Selected |
|--------|-------------|----------|
| Speech-to-Text then Gemini | Google Cloud Speech-to-Text generates transcript; Gemini/ADK handles semantic formatting and suggestions. | ✓ |
| Gemini audio all-in-one | Send audio directly to Gemini for transcript, polishing, and extraction. | |
| Dual path configurable | Keep both paths behind config. | |

**User's choice:** Speech-to-Text then Gemini.
**Notes:** The discussion referenced official Google docs and chose clearer audit boundaries.

---

## Audio And Transcript Retention

### Durable audio storage

| Option | Description | Selected |
|--------|-------------|----------|
| No durable audio, transcript only | Do not retain original audio after STT. | |
| Short-lived audio in GCS | Store audio with a short retention/debug window. | |
| Durable all Journal audio | Store all recordings durably. | |
| Consent-gated durable archive | Store durable GCS audio only when owner explicitly consents for future voice clone candidate material. | ✓ |

**User's choice:** Consent-gated durable archive.
**Notes:** The user raised future voice cloning. Recommendation was to avoid default durable audio because voice recordings are sensitive biometric material.

### Transcript persistence

| Option | Description | Selected |
|--------|-------------|----------|
| Owner-visible raw transcript plus polished draft | Save raw transcript and polished draft for owner review. | |
| Polished draft only | Save polished draft and annotations, not raw transcript. | ✓ |
| Raw transcript transient only | Keep raw transcript only during review session. | |

**User's choice:** Polished draft only.
**Notes:** Raw transcript remains transient input and must not enter Journal persistence, memory, vector, proposals, or audit payloads.

### Cancel/failure handling

| Option | Description | Selected |
|--------|-------------|----------|
| Discard on cancel/failure | Delete temporary audio/transcript on cancel, retake, STT failure, or LLM failure. | ✓ |
| Keep failed artifacts for debug | Retain failed audio/transcript briefly for debugging. | |
| Ask user after failure | Ask the owner whether to keep failed artifacts. | |

**User's choice:** Discard on cancel/failure.
**Notes:** Only minimal non-sensitive error metadata/audit remains.

### Deletion/reset behavior

| Option | Description | Selected |
|--------|-------------|----------|
| Delete with journal/account reset | Delete associated audio artifacts and metadata when deleting Journal or resetting account data. | ✓ |
| Reset deletes, entry delete detaches | Account reset deletes audio; entry deletion only detaches. | |
| Soft-delete first | Soft-delete entry/audio and purge later. | |

**User's choice:** Delete with journal/account reset.
**Notes:** This keeps deletion behavior understandable and aligns with account reset expectations.

---

## Journal Draft And Tags Model

### Persisted Journal entry structure

| Option | Description | Selected |
|--------|-------------|----------|
| Draft plus structured annotations | Save polished draft, spans, tags, linked suggestion ids, metadata, and confirmation state. | ✓ |
| Plain draft only | Save only a polished text draft. | |
| Draft plus full extraction payload | Embed full Gemini extraction payload in the Journal entry. | |

**User's choice:** Draft plus structured annotations.
**Notes:** Raw transcript is not persisted.

### Tag representation

| Option | Description | Selected |
|--------|-------------|----------|
| Typed spans with target refs | Persist typed spans with label, confidence, status, proposal/setup refs, and routes. | ✓ |
| Markdown-like inline text | Use inline markdown-like hashtags as the primary data model. | |
| Tags separate from text only | Show tags in a list outside the draft. | |

**User's choice:** Typed spans with target refs.
**Notes:** The user asked for tradeoff analysis between typed spans and markdown-like text. The selected compromise is typed spans as source of truth with markdown-like display labels.

### Journal lifecycle

| Option | Description | Selected |
|--------|-------------|----------|
| Draft lifecycle | Support processing, review_ready, saved, archived/deleted, and failed. | ✓ |
| Saved only | Persist only successful saved entries. | |
| Proposal-like review states | Model Journal states like pending/shown/confirmed/ignored. | |

**User's choice:** Draft lifecycle.
**Notes:** This supports real async or semi-async STT/LLM processing.

### Narrative/setup boundary

| Option | Description | Selected |
|--------|-------------|----------|
| Journal owns narrative, proposals own setup | Journal stores draft/annotations and refs; proposals/setup records own executable setup. | ✓ |
| Journal embeds setup suggestions | Store suggestion payloads inside Journal entries. | |
| Journal directly writes setup records | Saving Journal directly creates setup records. | |

**User's choice:** Journal owns narrative, proposals own setup.
**Notes:** This preserves Phase 3 owner review and audit boundaries.

---

## Suggestion Confirmation Path

### Default suggestion flow

| Option | Description | Selected |
|--------|-------------|----------|
| Create agent proposals from Journal | Journal extraction creates proposals linked by annotation `proposalId`. | ✓ |
| Inline Journal-only confirmation | Click tag and write setup snapshot directly from Journal. | |
| Mixed path by type | Use different paths for routine vs asset/contact. | |

**User's choice:** Create agent proposals from Journal.
**Notes:** This keeps Journal suggestions in the existing review/audit chain.

### Routine carry-forward

| Option | Description | Selected |
|--------|-------------|----------|
| Journal modal reviews proposal, backend writes Routine | Modal edits complete `Routine`; proposal review validates and writes backend record. | ✓ |
| Journal adds routine through snapshot hook | Direct frontend `addRoutine()` and snapshot save. | |
| Send user to Routines page | Navigate user to manually create routine. | |

**User's choice:** Journal modal reviews proposal, backend writes Routine.
**Notes:** This closes Phase 03.1's deferred Journal routine persistence path.

### Asset/contact tag behavior

| Option | Description | Selected |
|--------|-------------|----------|
| Same review modal pattern | Asset/contact tags open proposal review modals with confirm, edit-confirm, ignore. | ✓ |
| Navigate to plan module first | Tag click routes to plan module page. | |
| Display only in Phase 4 | Highlight asset/contact tags without persistence. | |

**User's choice:** Same review modal pattern.
**Notes:** Keeps asset/contact/routine interactions consistent.

### Save gating

| Option | Description | Selected |
|--------|-------------|----------|
| Keep proposals pending, show badges | Allow Journal save while suggestions remain pending. | |
| Require resolving before save | If proposals exist, owner must confirm, edit-confirm, or ignore all before saving. | ✓ |
| Auto-ignore on save | Unresolved suggestions are ignored when saving. | |

**User's choice:** Require resolving before save.
**Notes:** User clarified that Journal entries may not include assets or other setup content. If none are detected, save directly. If important setup information is detected, the owner intentionally said it and should resolve it before saving.

---

## the agent's Discretion

- Exact backend endpoint names, model file placement, provider class names, and UI component decomposition can be chosen during planning as long as they preserve the decisions in `04-CONTEXT.md`.

## Deferred Ideas

- User-visible TTS playback or generated spoken responses.
- Voice clone training, voice cloning key generation, or voice clone delivery.
- Live streaming transcription while recording.
- Browser Web Speech API fallback.
- Durable storage of all Journal audio by default.
- Soft-delete/recovery windows for Journal/audio artifacts.
