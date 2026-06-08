# Phase 05: Implement real voice AI onboarding and replace onboarding mock flow - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-06-08
**Phase:** 05-implement-real-voice-ai-onboarding-and-replace-onboarding-mo
**Areas discussed:** Agent conversation model, Spoken agent voice (TTS), Turn-taking & recording, Review timing & save gate

---

## Agent Conversation Model

### How should the agent decide what to say/ask next?

| Option | Description | Selected |
|--------|-------------|----------|
| Scripted stages, AI extracts only | Fixed predictable script; Gemini only extracts | |
| AI-driven adaptive dialogue | Gemini generates each next prompt dynamically | |
| Scripted stages + light AI follow-ups | Fixed stage backbone with one optional gentle follow-up per stage | ✓ |

**User's choice:** Scripted stages + light AI follow-ups

### What should the scripted stages cover?

| Option | Description | Selected |
|--------|-------------|----------|
| Keep mock scope: people + legacy assets | Two capture stages | |
| Add routines stage | People + assets + routines | |
| Full setup coverage | Persona + people + assets + routines | ✓ |

**User's choice:** Full setup coverage (persona/tone → people → assets → routines)

### How should owners move through (or skip) the stages?

| Option | Description | Selected |
|--------|-------------|----------|
| Every stage skippable, exit anytime | Skip control per stage; finish/exit at any point | ✓ |
| Linear, must reach wrap-up | Step through all stages before entering app | |
| Persona required, rest skippable | Persona required, capture stages skippable | |

**User's choice:** Every stage skippable, exit anytime

### How should the persona/tone stage be captured?

| Option | Description | Selected |
|--------|-------------|----------|
| Simple tap choice | Binary persona setting, no extraction | |
| Voice + proposal like other stages | Spoken, extracted, reviewed like everything else | ✓ |
| Tap choice with optional voice note | Hybrid | |

**User's choice:** Voice + proposal like other stages
**Notes:** User wants full consistency — everything spoken goes through the same extract→review path. Flagged that a persona/profile-fact proposal type may need adding beyond Phase 04's contacts/assets/routines.

---

## Spoken Agent Voice (TTS)

### How should the agent's spoken voice work?

| Option | Description | Selected |
|--------|-------------|----------|
| Autoplay spoken, text always visible | Synthesized prompts autoplay with transcript shown | ✓ |
| Tap-to-play | Text-first, tap speaker to hear | |
| Owner chooses at start | One-time voice on/off setting | |

**User's choice:** Autoplay spoken, text always visible

### When audio is slow/fails/blocked, how should onboarding behave?

| Option | Description | Selected |
|--------|-------------|----------|
| Never block on audio | Text + respond available instantly; audio is enhancement only | ✓ |
| Brief wait, then fall back | Short 'preparing voice' state, then text fallback | |

**User's choice:** Never block on audio
**Notes:** Synthesis caching (pre-generate fixed prompts vs on-demand) left to research.

---

## Turn-Taking & Recording

### How should the owner record each spoken answer?

| Option | Description | Selected |
|--------|-------------|----------|
| Per-stage push-to-talk (tap to start/stop) | Batch model mirroring Phase 04 journal | |
| Continuous listening session | Open mic, auto turn detection | ✓ |
| Push-to-talk, hold to speak | Walkie-talkie batch | |

**User's choice:** Continuous listening session
**Notes:** Divergence from Phase 04 batch STT — flagged streaming STT + VAD as the headline technical lift.

### How does the owner know it's listening and stay in control?

| Option | Description | Selected |
|--------|-------------|----------|
| Auto-advance on pause + always-visible controls | Pause detection advances; persistent indicator + Pause/Mute + Redo | ✓ |
| Auto-detect pause, owner confirms turn end | Confirm before advancing | |
| Continuous, owner taps to end each turn | No auto turn detection | |

**User's choice:** Auto-advance on pause + always-visible controls

---

## Review Timing & Save Gate

### When should the owner review/confirm suggestions?

| Option | Description | Selected |
|--------|-------------|----------|
| Batched at /onboarding/summary | All proposals reviewed together after talk | |
| Inline per-stage review sheets | Review each stage's suggestions before moving on | ✓ |
| Inline quick-glance, full review at summary | Ambient chips inline, decisions at summary | |

**User's choice:** Inline per-stage review sheets
**Notes:** User noted the frontend mock (`live/page.tsx` ReviewBottomSheet) is already implemented as a good reference.

### What's required before finishing onboarding?

| Option | Description | Selected |
|--------|-------------|----------|
| Nothing required — unresolved suggestions defer to dashboard | Never blocked; leftovers handled later | ✓ |
| Resolve current stage's sheet before advancing | Decide per-stage before next stage | |
| Must resolve all before finishing (journal-style) | Mirror Phase 04 journal gate | |

**User's choice:** Nothing required — unresolved suggestions defer to dashboard

### What happens to unreviewed suggestions?

| Option | Description | Selected |
|--------|-------------|----------|
| Persist as pending proposals, surface on dashboard | Stay pending agent_proposals, shown for later review | ✓ |
| Discard unreviewed suggestions | Dropped, must re-capture | |

**User's choice:** Persist as pending proposals, surface on dashboard

---

## Claude's Discretion

- TTS synthesis caching strategy (pre-generate fixed prompts vs on-demand).
- Google STT/TTS voice/model selection, route/collection/class names.
- Pause-detection thresholds and streaming transport mechanism.
- Fate of other static onboarding pages, forced-vs-optional onboarding, mid-conversation error-retry UX, and resume of interrupted onboarding (raised at the final gate; user chose to proceed to context).

## Deferred Ideas

- Tap-only persona setting (reconsider if voice persona extraction proves unreliable).
- Per-turn push-to-talk batch fallback if streaming STT proves infeasible.
- TTS pre-generation/caching optimization.
- Forcing onboarding, error-retry UX, resume of interrupted onboarding, fate of legacy static onboarding pages.
- Phone-call / delivery providers (NOTF-03, DELIV-*) — separate future phase.
