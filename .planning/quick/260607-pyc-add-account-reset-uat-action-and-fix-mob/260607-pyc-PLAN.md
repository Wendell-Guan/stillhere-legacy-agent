---
quick_id: 260607-pyc
status: planned
date: 2026-06-07
---

# Quick Task 260607-pyc: Add Account Reset UAT Action and Fix Mobile Modal/Check-in Layout

## Goal

Let a signed-in owner reset their StillHere app data from Account settings so the same Google login can be used for a fresh UAT pass. Fix the sign-out confirmation overlay so it covers the full viewport and is centered. Move the Check-in mood panel slightly lower so it reads centered on the mobile frame.

## Plan

1. Add a protected backend endpoint that deletes only the current Firebase uid's StillHere data and cannot run without a verified bearer token.
2. Add frontend API/local-storage helpers to reset the current owner snapshot and onboarding state.
3. Add a destructive Account settings action with a confirmation dialog.
4. Replace the sign-out dialog overlay with reusable full-viewport modal styling.
5. Adjust the Check-in mood panel spacing.
6. Verify with backend tests plus frontend lint/build or focused E2E where feasible.
