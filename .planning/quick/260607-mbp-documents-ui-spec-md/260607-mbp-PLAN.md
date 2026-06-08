# Quick Task 260607-mbp: 更新 Documents/UI_SPEC.md 以反映当前前端状态

## Goal

Update `Documents/UI_SPEC.md` so it describes the current `frontend/` implementation rather than the older high-level visual concept.

## Scope

- Inspect the current Next.js app routes, shared components, styling tokens, data hooks, and e2e coverage.
- Replace stale UI claims with implementation-accurate route, layout, component, data-state, and known-gap guidance.
- Keep the document focused on UI behavior and frontend state; do not redesign or refactor code.

## Verification

- Compare the updated document against `frontend/src/app`, `frontend/src/components`, `frontend/src/lib`, `frontend/src/app/globals.css`, and `frontend/tests/e2e/app-shell.spec.ts`.
- Run a lightweight documentation sanity check by reading the updated file.
