---
phase: 05
slug: implement-real-voice-ai-onboarding-and-replace-onboarding-mo
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-06-08
---

# Phase 05 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest (backend) + jest/RTL (frontend) — confirm exact versions in Wave 0 |
| **Config file** | backend: `pyproject.toml`/`pytest.ini`; frontend: `jest.config` — confirm in Wave 0 |
| **Quick run command** | `cd backend && pytest -q` |
| **Full suite command** | `cd backend && pytest` then frontend test suite |
| **Estimated runtime** | ~TBD seconds (set after Wave 0) |

---

## Sampling Rate

- **After every task commit:** Run `cd backend && pytest -q`
- **After every plan wave:** Run full suite (backend + frontend)
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** TBD seconds (set after Wave 0)

---

## Per-Task Verification Map

> Derived by the planner from RESEARCH.md's requirements→test map (10 rows) and the four
> Critical SEC-05 / review-gate Wave 0 dimensions. Populated during planning / Nyquist audit.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 05-01-01 | 01 | 0 | SEC-05 | T-05-01 | Raw transcript never persisted in proposals/journal/vector/audit | unit | `cd backend && pytest -q` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

> RESEARCH.md flags four Critical dimensions (SEC-05 no-raw-transcript + the confirm/edit-confirm/ignore
> review gate before durable writes). Wave 0 must stub tests for these before implementation.

- [ ] Backend test stubs for SEC-05 (no raw transcript in any persisted store)
- [ ] Backend test stubs for `agent_proposals` `source="onboarding_transcript"` review gate (confirm / edit-confirm / ignore)
- [ ] Backend test stubs for persona proposal type → `profile_settings.agentPersonaMode` settings-update write
- [ ] Shared fixtures for fake STT/TTS providers (reuse Phase 04 `voice/fakes.py`)

*Planner refines exact file paths.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Continuous-listening streaming STT + pause auto-advance | AI-01/AI-02 | Requires live mic + Google STT streaming session; not unit-testable deterministically | Manual: speak through a stage, confirm pause auto-advances and transcript renders |
| TTS autoplay + never-block-on-audio fallback | AI-02 | Requires browser audio playback | Manual: load stage, confirm prompt autoplays and text+respond available instantly if audio slow/blocked |

*Planner may convert transport/VAD logic to automated tests where deterministic.*

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < TBDs
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
