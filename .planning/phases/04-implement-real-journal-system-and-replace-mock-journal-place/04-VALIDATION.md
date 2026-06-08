---
phase: 04
slug: implement-real-journal-system-and-replace-mock-journal-place
status: approved
nyquist_compliant: true
wave_0_complete: false
created: 2026-06-08
---

# Phase 04 - Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest 8.x, Playwright 1.60, Next.js ESLint |
| **Config file** | `backend/tests/conftest.py`, `frontend/playwright.config.ts`, `frontend/package.json` |
| **Quick run command** | `cd backend; python -m pytest tests/test_agent_extraction.py tests/test_agent_proposal_review.py` |
| **Full suite command** | `cd backend; python -m pytest`; `cd frontend; npm run lint`; `cd frontend; npm run test:e2e` |
| **Estimated runtime** | ~180 seconds local full suite, excluding real Google UAT |

---

## Sampling Rate

- **After every task commit:** Run the relevant quick command for touched surface:
  - backend service/model/routes: `cd backend; python -m pytest tests/test_journal*.py tests/test_voice*.py tests/test_agent_proposal_review.py`
  - frontend Journal UI/data helpers: `cd frontend; npm run lint`
- **After every plan wave:** Run `cd backend; python -m pytest` and `cd frontend; npm run lint`
- **Before `$gsd-verify-work`:** Full suite must be green: `cd backend; python -m pytest`; `cd frontend; npm run lint`; `cd frontend; npm run test:e2e`
- **Max feedback latency:** 180 seconds for automated validation, excluding explicit real Google STT/GCS UAT

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 04-01-01 | 01 | 1 | AI-01, AI-02 | T-04-01 | Shared STT provider has no silent product mock fallback; unit tests can inject fake provider | unit | `cd backend; python -m pytest tests/test_voice_service.py` | No | pending |
| 04-01-02 | 01 | 1 | SEC-05 | T-04-02 | Raw transcript is transient and not persisted to journal entries, memory chunks, proposals, or audit payloads | unit | `cd backend; python -m pytest tests/test_journal_processing.py tests/test_audit.py` | No | pending |
| 04-01-03 | 01 | 1 | DATA-04 | T-04-03 | Temp audio is deleted on cancel, retake, STT failure, LLM failure, journal delete, and account reset | unit | `cd backend; python -m pytest tests/test_voice_artifacts.py tests/test_actor_scope.py` | No | pending |
| 04-02-01 | 02 | 2 | AUTH-03 | T-04-04 | Owner-scoped Journal APIs reject missing/invalid token and prevent cross-owner reads/writes/deletes | api | `cd backend; python -m pytest tests/test_journal_api.py tests/test_actor_scope.py` | No | pending |
| 04-02-02 | 02 | 2 | AI-04, AI-05 | T-04-05 | Journal extraction creates proposal refs; setup records are written only after confirm or edit-confirm | unit/api | `cd backend; python -m pytest tests/test_journal_proposals.py tests/test_agent_proposal_review.py` | No | pending |
| 04-02-03 | 02 | 2 | SETUP-07 | T-04-06 | Confirmed Journal routine writes complete backend `Routine` fields and is manageable from routines module data | unit/api | `cd backend; python -m pytest tests/test_journal_proposals.py`; `cd frontend; npm run lint` | No | pending |
| 04-03-01 | 03 | 3 | AI-01, AI-02 | T-04-07 | Frontend records with MediaRecorder, uploads FormData with bearer auth, and does not set multipart Content-Type manually | e2e/static | `cd frontend; npm run lint`; `cd frontend; npm run test:e2e -- --grep Journal` | No | pending |
| 04-03-02 | 03 | 3 | AI-05 | T-04-08 | Save is disabled while generated proposals are unresolved and enabled only after confirm, edit-confirm, or ignore | e2e | `cd frontend; npm run test:e2e -- --grep Journal` | No | pending |
| 04-03-03 | 03 | 3 | AI-01 | T-04-09 | `/journal` lists only owner saved entries and new users see an empty state with no hardcoded mock draft content | e2e/api | `cd frontend; npm run test:e2e -- --grep Journal`; `cd backend; python -m pytest tests/test_journal_api.py` | No | pending |
| 04-04-01 | 04 | 4 | DATA-04, SEC-05 | T-04-10 | Consent-gated durable audio metadata exists only after explicit owner consent and account reset deletes durable GCS artifact metadata | unit/manual | `cd backend; python -m pytest tests/test_voice_artifacts.py tests/test_journal_api.py` | No | pending |
| 04-04-02 | 04 | 4 | SEC-05, AI-06 | T-04-11 | Audit, observability, retry, failure, save, delete, and reset paths strip raw transcript, audio paths, and sensitive draft/setup values | unit/eval | `cd backend; python -m pytest tests/test_journal_processing.py tests/test_journal_ai_evals.py tests/test_audit.py tests/test_voice_artifacts.py` | No | pending |
| 04-04-03 | 04 | 4 | AI-03, AI-04, AI-05 | T-04-12 | Synthetic AI evals, Promptfoo config/docs, and real-Google UAT checklist prove no-invention, proposal gating, no mock fallback, and manual credential path | unit/e2e/manual | `cd backend; python -m pytest tests/test_journal_ai_evals.py tests/test_journal_processing.py tests/test_journal_proposals.py tests/test_voice_artifacts.py`; `cd frontend; npm run lint`; `cd frontend; npm run test:e2e -- --grep Journal`; `cd frontend; npm exec promptfoo@latest -- eval -c evals/journal.promptfoo.json` | No | pending |

*Status: pending, green, red, flaky*

---

## Wave 0 Requirements

- [ ] `backend/tests/test_voice_service.py` - fake STT/TTS provider boundaries, Google STT request construction with monkeypatched client, missing provider config failures.
- [ ] `backend/tests/test_voice_artifacts.py` - temp GCS helper behavior, durable artifact metadata, consent version, delete calls, reset cleanup.
- [ ] `backend/tests/test_journal_processing.py` - polished draft only, structured annotations, proposal refs, raw transcript leakage checks.
- [ ] `backend/tests/test_journal_api.py` - owner-scoped process/list/save/delete routes, auth failures, lifecycle states, save gating.
- [ ] `backend/tests/test_journal_proposals.py` - proposal source refs, annotation status updates, full routine field review/write path.
- [ ] `backend/tests/test_journal_ai_evals.py` - deterministic synthetic evals that fake ADK/Gemini/STT/GCS and never call paid Google APIs.
- [ ] `frontend/tests/e2e/journal.spec.ts` - recording/process/review/save flow with route mocks, no mock content, unresolved proposal save gate, routine modal fields.
- [ ] `frontend/src/lib/stillhere-data.ts` - FormData-safe request helper covered by source assertion or frontend test.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Real Google STT/GCS UAT | AI-01, AI-02, DATA-04 | Unit tests must not call paid/external Google APIs; user selected real credentials for UAT/integration | Configure Google ADC or service account, Speech-to-Text API, audio bucket, bucket permissions, Firebase token, and Gemini credentials. Record a short Journal note, stop, process, review draft, resolve proposals, save, revisit `/journal`, and confirm routine appears in `/profile/plan/routines`. |
| Consent-gated durable audio in real bucket | DATA-04, SEC-05 | Requires inspecting configured GCS bucket state | Save without audio consent and verify no temp object remains. Save with explicit voice-clone candidate consent and verify one owner-scoped durable object plus metadata exists. Run account reset and verify object and metadata are deleted. |
| Browser microphone permission UX | AI-01 | Browser permission prompts are not reliably automated across all local browsers | Deny microphone permission and verify clear error/retry path. Grant permission and verify recording state, stop action, processing state, and retake/cancel cleanup. |

---

## Validation Sign-Off

- [x] All tasks have automated verify targets or Wave 0 dependencies.
- [x] Sampling continuity: no 3 consecutive tasks without automated verify.
- [x] Wave 0 covers all missing references.
- [x] No watch-mode flags.
- [x] Feedback latency target is under 180 seconds for automated validation.
- [x] `nyquist_compliant: true` set in frontmatter.

**Approval:** approved 2026-06-08
