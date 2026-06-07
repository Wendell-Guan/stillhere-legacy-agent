---
phase: "01"
slug: ui-foundation-and-product-shell
status: approved
nyquist_compliant: true
wave_0_complete: true
created: 2026-06-06
updated: 2026-06-06
---

# Phase 01 — Validation Strategy

Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Playwright Test 1.60.0 |
| **Config file** | `frontend/playwright.config.ts` |
| **Quick run command** | `cd frontend; npm run lint` |
| **Full suite command** | `cd frontend; npm run lint; npm run build; npm run test:e2e` |
| **Estimated runtime** | ~30 seconds |

---

## Sampling Rate

- **After every task commit:** Run `cd frontend; npm run lint` when source changed.
- **After every plan wave:** Run `cd frontend; npm run lint; npm run build; npm run test:e2e`.
- **Before `$gsd-verify-work`:** Full suite must be green.
- **Max feedback latency:** ~30 seconds for lint/build/E2E on this Phase 1 frontend scope.

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 01-01-01 | 01 | 1 | UI-01 | T-01-01 | Root and owner routes use declarative app navigation. | browser e2e | `cd frontend; npm run test:e2e` | yes: `frontend/tests/e2e/app-shell.spec.ts` | green |
| 01-01-02 | 01 | 1 | UI-04 | T-01-02 | Owner shell navigation has stable controls across desktop and mobile projects. | browser e2e | `cd frontend; npm run test:e2e` | yes: `frontend/tests/e2e/app-shell.spec.ts` | green |
| 01-01-03 | 01 | 1 | OPS-03 | T-01-SC | Frontend exposes deterministic local verification scripts. | lint/build/e2e | `cd frontend; npm run lint; npm run build; npm run test:e2e` | yes: `frontend/package.json`, `frontend/playwright.config.ts` | green |
| 01-02-01 | 02 | 2 | UI-02 | T-01-04 | Dashboard communicates local demo readiness without claiming real backend truth. | browser e2e | `cd frontend; npm run test:e2e` | yes: `frontend/tests/e2e/app-shell.spec.ts` | green |
| 01-02-02 | 02 | 2 | UI-03 | T-01-05 | Setup completeness and missing-task links are driven by shared demo state. | browser e2e | `cd frontend; npm run test:e2e` | yes: `frontend/tests/e2e/app-shell.spec.ts` | green |
| 01-02-03 | 02 | 2 | UI-05 | T-01-06 / T-01-07 | Product copy avoids legal-will replacement and raw secret disclosure claims. | browser e2e | `cd frontend; npm run test:e2e` | yes: `frontend/tests/e2e/app-shell.spec.ts` | green |
| 01-03-01 | 03 | 3 | UI-01 | T-01-08 / T-01-09 | Public verification and unlock routes render directly and remain scoped. | browser e2e | `cd frontend; npm run test:e2e` | yes: `frontend/tests/e2e/app-shell.spec.ts` | green |
| 01-03-02 | 03 | 3 | UI-04 | T-01-11 | Public routes do not render owner bottom navigation in desktop/mobile projects. | browser e2e | `cd frontend; npm run test:e2e` | yes: `frontend/tests/e2e/app-shell.spec.ts` | green |
| 01-03-03 | 03 | 3 | UI-05 | T-01-08 / T-01-09 | Verification and unlock routes state simulation, locked delivery, and no private release. | browser e2e | `cd frontend; npm run test:e2e` | yes: `frontend/tests/e2e/app-shell.spec.ts` | green |
| 01-03-04 | 03 | 3 | OPS-03 | T-01-12 | Deployment docs preserve Cloud Run/Firebase/static-export guidance and verification gate. | doc assertion | `cd frontend; npm run test:e2e` | yes: `frontend/tests/e2e/app-shell.spec.ts` | green |

---

## Requirement Coverage

| Requirement | Status | Automated Evidence |
|-------------|--------|--------------------|
| UI-01 | covered | Root redirect, login branding, owner routes, `/auth/verify`, `/verify-death`, and `/legacy-portal` are asserted in `app-shell.spec.ts`. |
| UI-02 | covered | Dashboard setup hub heading, readiness callout, and product state are asserted in `app-shell.spec.ts`. |
| UI-03 | covered | Dashboard completion, missing task prompts, and setup navigation are asserted in `app-shell.spec.ts`. |
| UI-04 | covered | Desktop and mobile Chrome projects run the route and interaction checks; owner navigation absence is asserted on public routes. |
| UI-05 | covered | Legal-positioning, simulation, no-private-release, and sensitive-data avoidance copy are asserted in `app-shell.spec.ts`. |
| OPS-03 | covered | Deployment guidance content is asserted in `app-shell.spec.ts`; local verification commands are in `package.json`. |

---

## Wave 0 Requirements

Existing infrastructure covers all phase requirements.

---

## Manual-Only Verifications

All phase behaviors have automated verification.

---

## Validation Audit 2026-06-06

| Metric | Count |
|--------|-------|
| Gaps found | 1 |
| Resolved | 1 |
| Escalated | 0 |

Resolved gap:

- **OPS-03:** Added automated Playwright assertion that reads `frontend/DEPLOYMENT.md` and verifies Cloud Run, Firebase Hosting rewrites, static export constraints, environment guidance, and lint/build/E2E deployment gate copy.

---

## Validation Sign-Off

- [x] All tasks have automated verify commands or existing test infrastructure.
- [x] Sampling continuity: no 3 consecutive tasks without automated verification.
- [x] Wave 0 covers all missing references.
- [x] No watch-mode flags in verification commands.
- [x] Feedback latency is under 60 seconds for lint/build/E2E on this phase.
- [x] `nyquist_compliant: true` set in frontmatter.

**Approval:** approved 2026-06-06
