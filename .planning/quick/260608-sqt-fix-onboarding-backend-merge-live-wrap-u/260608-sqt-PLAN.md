# Quick Task 260608-sqt: Fix onboarding backend merge, live wrap-up timing, bottom input layout, and summary editor save flow

**Date:** 2026-06-09
**Status:** In progress

## Goal

Improve the current onboarding backend wire-up and mobile UI based on UAT:

- Merge repeated captures for the same contact instead of appending a new card every turn.
- Keep the live conversation input docked at the bottom of the phone frame.
- Do not move to review just because one contact or asset exists.
- Let the agent invite wrap-up in its prompt, while the UI shows review when the agent is ready, the user says done, or the conversation reaches 8 user turns.
- Make onboarding summary edits explicit and persisted.
- Remove redundant onboarding summary footer actions.
- Delete Category from the onboarding Bills editor.

## User Decisions

- Wrap-up behavior: adopted. The agent should autonomously follow up and include an English completion hint when ready: users can say "I'm done" when there is nothing else to add.
- Bills Category: option A. Remove Category from onboarding manual editing.

## Plan

1. Backend onboarding agent
   - Add a structured turn result with `reply`, `added`, `changed`, and `ready_to_review`.
   - Extend the capture tool with `ready_to_review`.
   - Strengthen the prompt around follow-up and completion hints.
   - Merge contacts by normalized name/relationship or contact detail, and attach phone-only follow-ups to the most likely current contact.
   - Save snapshots when either new records are added or existing records are changed.

2. Frontend live conversation
   - Add `readyToReview` to the API contract.
   - Track user turn count and explicit done phrases.
   - Stop auto-advancing from `contacts.length` or `assets.length`.
   - Show wrap-up CTA only from readiness/done/turn threshold.
   - Keep the input dock at the bottom through flex layout.

3. Summary editor
   - Replace static `defaultValue` fields with section-specific draft state.
   - Add explicit Save and Cancel/Back controls.
   - Persist saved edits through `setData`.
   - Remove bottom `Edit details` and `Add more` buttons.
   - Omit Bills Category from onboarding editor rows.

4. Verification
   - Add focused backend tests for contact merge behavior.
   - Add focused frontend/source-level assertions for the onboarding summary editor and live layout contract.
   - Run targeted backend tests, frontend lint/build as feasible.

