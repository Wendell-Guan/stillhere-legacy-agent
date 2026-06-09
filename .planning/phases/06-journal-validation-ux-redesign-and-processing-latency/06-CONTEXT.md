# Phase 6: Journal validation UX redesign and processing latency - Context

**Gathered:** 2026-06-09
**Status:** Ready for planning
**Source:** Live design discussion (2026-06-09), captured by orchestrator in lieu of discuss-phase

<domain>
## Phase Boundary

The Journal "stop recording → review draft → save" flow has two UAT-confirmed problems:

1. **Latency:** After the user clicks Stop, processing still takes ~17s with only a static "Processing…" spinner. Plan A (quick task 260608-t58) added a synchronous STT path, inline proposals, reduced Gemini retry/token cost, and per-stage timing logs — but the wait remains unacceptable and the real bottleneck is not yet measured.

2. **Validation UX:** The draft highlights detected entities (contact names, assets) as clickable spans, and the **Save button stays greyed until the user clicks and resolves every one** (`canSave = review_ready && unresolvedCount === 0` in `frontend/src/app/(main)/journal/new/page.tsx`). Users don't know they must click the highlights — they only see a disabled Save and get confused. This mandatory per-span validation is incoherent with how users think.

This phase removes the mandatory-validation gate, moves validation to the agent (validating detected entities against the user's already-stored records), surfaces a gentle non-blocking review panel only when needed, keeps highlights as optional click-to-enrich affordances, and reduces + instruments the post-stop latency.

In scope: contacts, assets, AND routines.
</domain>

<decisions>
## Implementation Decisions (LOCKED — do not revisit)

### Save gating
- **Save is never blocked by suggestions.** Remove the `unresolvedCount === 0` gate entirely. The journal text saves whenever the draft is ready.

### Agent-driven entity resolution (Gemini-driven)
- The journal AI (today fed empty `owner_context={}` in `backend/app/services/journal_ai/adk_processor.py`) now **receives the owner's existing contacts/assets/routines** and tags each detected entity as:
  - `match` — links to an existing record by id (silent; no panel, no prompt)
  - `new` — not in stored data
  - `ambiguous` — possible match(es); carries candidate record ids
- This is **Gemini-driven**, NOT a reuse of `agent.py`'s deterministic `_find_matching_contact` as the primary matcher. (The deterministic matcher may still serve as a guard/fallback, but the model does resolution given owner context.)
- **PII boundary:** only identifying fields go into the model context — names, relationships, asset titles/types/locations, routine titles. NEVER access details, account numbers, recovery instructions, PINs, or seed phrases.

### Highlights = optional click-to-enrich
- Detected entities stay as clickable highlights in the draft text. Tapping one opens a **per-entity detail panel** showing its status (new / matched "Mary" / ambiguous → candidate picker), editable fields, and one action (Add / Update existing / Keep / Ignore).
- Clicking is **optional enrichment**, never required to save. Example: "I have a house in Lafayette" → "house in Lafayette" highlighted → tap → panel to specify the street address or other details.

### Auto review panel
- When there is **≥1 `new` or `ambiguous` item**, a **dismissible review panel auto-slides up** (mirroring the onboarding "Review what I captured" `ReviewBottomSheet` in `frontend/src/app/onboarding/live/page.tsx`). Save remains available beneath it.
- One new/ambiguous item → open directly to its detail panel. Several → open an onboarding-style list; each row taps into its detail.
- If processing finds only confident matches (or nothing), **no panel appears** and Save is immediate.

### Staged decisions, commit at Save
- Panel actions (Add / Update / Ignore) **stage decisions client-side**; nothing is written to contacts/assets at panel-confirm time.
- All staged add/update/ignore decisions **commit atomically when the journal entry is Saved**. Retake/cancel discards them cleanly with no orphaned records.
- This reworks today's `reviewAgentProposal` immediate-apply semantics (today confirm creates a setup record immediately).
- A new **"update existing record" proposal kind** is required so enrichment of a matched contact/asset/routine is supported (today proposals only ever CREATE new records).

### Latency (folded into this phase)
- Move the temp-audio **GCS upload off the STT critical path** for the synchronous path (the sync `recognize` uses in-memory `content` bytes and does not need the GCS object; GCS is only needed for audio retention at save-time).
- **Log the STT path actually taken** (`sync` vs `batch_fallback`) alongside the existing per-stage `journal_stage` elapsed-ms logs, so the next real run self-diagnoses. Suspect: sync `recognize` may be silently falling back to the slow `batch_recognize` for WebM/Opus clips (the current code catches all exceptions and falls back — see `backend/app/services/voice/google_stt.py:37-45`).
- Then measure `gemini_draft` (the remaining likely-dominant cost) from a real run.

### Defaults (orchestrator discretion unless overridden)
- Silent matches with nothing to add produce no proposal and no panel row.
- Staging is held client-side until Save (no half-committed proposal records), so cancel is always clean.
</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Journal processing pipeline (latency + resolution wiring)
- `backend/app/services/journal_processing.py` — `process_journal_recording` orchestration; where GCS upload, STT, and Gemini draft run serially; where timing logs live.
- `backend/app/services/voice/google_stt.py` — sync `recognize` vs `batch_recognize`, the silent fallback, `_SYNC_RECOGNIZE_MAX_BYTES`.
- `backend/app/services/voice/types.py` — `TranscriptionRequest` (now carries optional `content` bytes).
- `backend/app/services/journal_ai/adk_processor.py` — ADK `LlmAgent` + `JournalProcessingResult` output schema; where `owner_context={}` is passed today.
- `backend/app/services/journal_ai/prompts.py` — `JOURNAL_AGENT_INSTRUCTION`.
- `backend/app/services/journal_ai/schemas.py` — `JournalProcessingResult`, `JournalAiSetupProposalDraft` (proposal draft shape, includes routine kind).
- `backend/app/core/config.py` — `journal_ai_*`, STT settings.

### Proposals + save flow (staged-commit + update kind)
- `backend/app/services/agent_proposals.py` — `persist_agent_proposals`, `review_agent_proposal`; the proposal lifecycle to rework.
- `backend/app/services/journal_store.py` — `mark_review_ready`, `save_journal_entry`, `cancel_journal_entry`.
- `backend/app/models/stillhere.py` — `JournalProcessResponse` (now has `proposals`), `AgentProposalRecord`, `ProposalReviewRequest`, `Contact`, `Asset`, `Routine`.
- `backend/app/api/routes.py` — journal process/save/cancel + proposal review endpoints.

### Entity-resolution reference (matching heuristics to inform the prompt)
- `backend/app/services/agent.py` — `_find_matching_contact`, `_merge_contact`, `_merge_into_snapshot`; the onboarding agent's contact resolution (model for what "match"/"ambiguous" mean). Note: no asset/routine matcher exists yet.
- `backend/app/services/snapshot_store.py` — `load_snapshot` (source of existing contacts/assets/routines for owner context).

### Frontend
- `frontend/src/app/(main)/journal/new/page.tsx` — the recording → review → save flow; the `unresolvedCount` gate; the clickable annotation spans; `ProposalDialog`.
- `frontend/src/app/onboarding/live/page.tsx` — `ReviewBottomSheet` pattern to mirror for the auto review panel.
- `frontend/src/lib/stillhere-data.ts` — API client types (`JournalProcessResponse`, `AgentProposal`, `saveJournalEntry`, `reviewAgentProposal`). NOTE: had uncommitted changes from another task earlier in the session; verify current state before editing.

### Tests
- `backend/tests/test_journal_processing.py`, `backend/tests/test_journal_api.py`, `backend/tests/test_journal_proposals.py`, `backend/app/services/voice/fakes.py`.
</canonical_refs>

<specifics>
## Specific Ideas

- The auto review panel should reuse the visual language of the onboarding `ReviewBottomSheet` (pills, avatar rows, single primary action), not invent a new style.
- The per-entity detail panel can extend/replace today's `ProposalDialog` (it already has contact/asset/routine field editors).
- Ambiguous resolution shows a candidate picker ("Is this your existing Mary, or someone new?") inside the same detail panel.
- Routines have no stored-entry matcher today; in practice most journal-detected routines will be `new`. Still feed existing routines into owner context for consistency.
</specifics>

<deferred>
## Deferred Ideas

- A dedicated **"pending suggestions" review surface** on the People/Documents pages (so items dismissed without action can be revisited later). For v1, dismissing the auto panel leaves the proposals as pending data (not destroyed) but un-promoted; no dedicated surface is built. Revisit after this phase.
- TTS / voice-clone retention changes are out of scope (audio retention at save-time is unchanged except for moving the upload off the STT critical path).
</deferred>

---

*Phase: 06-journal-validation-ux-redesign-and-processing-latency*
*Context captured: 2026-06-09 from live design discussion*
