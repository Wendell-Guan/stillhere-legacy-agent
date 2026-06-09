---
phase: 6
slug: journal-validation-ux-redesign-and-processing-latency
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-06-09
---

# Phase 6 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest (backend); tsc --noEmit + Playwright e2e (frontend) |
| **Config file** | backend/pyproject.toml / pytest; frontend/tsconfig.json, frontend/playwright config |
| **Quick run command** | `cd backend && python -m pytest tests/test_journal_processing.py tests/test_journal_api.py tests/test_journal_proposals.py -q` |
| **Full suite command** | `cd backend && python -m pytest -q` then `cd frontend && npx tsc --noEmit` |
| **Estimated runtime** | ~30–60 seconds backend; ~20s tsc |

---

## Sampling Rate

- **After every task commit:** Run the quick journal pytest subset.
- **After every plan wave:** Run the full backend suite + `tsc --noEmit`.
- **Before `/gsd:verify-work`:** Full suite green + a live manual journal recording.
- **Max feedback latency:** ~60 seconds.

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 6-01-* | 01 | 1 | latency/instrumentation | — | STT path + per-stage ms logged; GCS upload off STT critical path | unit | `cd backend && python -m pytest tests/test_journal_processing.py -q` | ✅ | ⬜ pending |
| 6-02-* | 02 | 2 | agent resolution | SEC (PII boundary) | owner context excludes access details; proposals carry resolution/new/match/ambiguous | unit | `cd backend && python -m pytest tests/test_journal_processing.py tests/test_journal_ai_evals.py -q` | ✅ | ⬜ pending |
| 6-03-* | 03 | 3 | staged-commit save | — | save gate removed; decisions applied atomically at save; update-existing path | unit | `cd backend && python -m pytest tests/test_journal_api.py tests/test_journal_proposals.py -q` | ⚠️ rewrite 409 test | ⬜ pending |
| 6-04-* | 04 | 3 | review-panel UX | — | Save never disabled; auto panel only on new/ambiguous; highlight click opens detail | type+e2e | `cd frontend && npx tsc --noEmit` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] Update fake processors in `backend/tests/test_journal_processing.py` and `backend/tests/test_journal_api.py` to accept the new `owner_context` kwarg on `process_transient_transcript`.
- [ ] Rewrite `test_journal_save_gate_blocks_unresolved_proposals_and_allows_ignored` (currently asserts a 409 save gate that this phase removes) to assert the new staged-commit behavior.

*Otherwise existing infrastructure (journal pytest suite, fakes, tsc) covers phase requirements.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Post-stop latency improvement | latency | Requires real Google STT + Gemini + audio | Record a real journal entry; confirm `journal_stage` logs show STT path = sync and reduced total; verify GCS upload overlaps STT. |
| Auto review panel + click-to-enrich | review-panel UX | Requires real AI-detected entities in a browser | Record an entry naming a new + an existing contact; confirm Save is enabled immediately, panel auto-slides only for new/ambiguous, tapping a highlight opens the detail panel. |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references (fake processor kwarg, 409 test rewrite)
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
