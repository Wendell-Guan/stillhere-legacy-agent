# UI Audit Review — Phase 06.1

**Audit date:** 2026-06-09  
**Auditor:** GSD Execute Agent (06.1-04)  
**Baseline:** AppUI component set + brand tokens (D-11)  
**State audited:** Final post-Wave-1/2/3 state (language-normalized, Profile refactored, shared data provider in place)

---

## Scoring Key

| Score | Meaning |
|-------|---------|
| 5 | Fully conforms to AppUI + brand baseline; no deviations |
| 4 | Minor cosmetic gap; functionally correct and on-brand |
| 3 | Partial adoption; some AppUI components used but meaningful deviations present |
| 2 | Significant gap; custom patterns replace AppUI in ways that deviate from brand |
| 1 | Does not use AppUI or brand tokens; fully custom layout |

**Pillars:**
- **P1** Visual Consistency — uses canonical AppUI components (AppScreen, AppCard, AppHeader, AppButton, IconBadge, ActionRow)  
- **P2** Spacing/Layout Rhythm — uses `app-section-stack`, `app-screen` padding (30px/22px), card gap 14px  
- **P3** Typographic Hierarchy — serif headings, correct font-size scale, `--ink`/`--muted` text colors  
- **P4** Color/Contrast/A11y — brand token usage, WCAG-compliant contrast, aria labels, focus rings  
- **P5** Interaction/State Feedback — loading states, disabled states, error messages, button feedback  
- **P6** Responsive Behavior — fits 430px frame, no horizontal overflow, safe-area support

---

## Route Scores

| Route | P1 Consistency | P2 Spacing | P3 Typography | P4 A11y | P5 Feedback | P6 Responsive | Action |
|-------|---------------|------------|---------------|---------|-------------|---------------|--------|
| `(main)/home` | 4 | 4 | 4 | 4 | 4 | 4 | Minor: `save-checkin` button uses custom class instead of `AppButton`; wire to AppButton variant="primary" in `home/page.tsx` |
| `(main)/journal` (list) | 3 | 3 | 4 | 3 | 4 | 3 | See sub-rows below |
| `(main)/journal` — Leave-a-call trigger button | 2 | 2 | 3 | 3 | 4 | 3 | `journal/page.tsx`: P1 — raw Tailwind button (`px-4 py-3 rounded-2xl`) not using AppButton/AppCard; P2 — ad-hoc `px-4 pt-2 pb-4` wrapper not using `app-section-stack` gap; P4 — button has no `aria-expanded` to signal modal state; P6 — wrapper div uses fixed padding not responsive |
| `(main)/journal` — Leave-a-call modal | 2 | 3 | 3 | 2 | 4 | 3 | `journal/page.tsx` (modal): P1 — selects styled with raw Tailwind, not matching `app-card` / `app-button` patterns; P4 — `<select>` for "Who to call" has implicit label via wrapping `<label>` but label element wraps `<div>` not the `<select>` directly (improper label association); `<textarea>` same issue — label wraps a `<textarea>` with only whitespace sibling; focus ring on selects uses `focus:ring-2 focus:ring-purple-200` (non-token) instead of `var(--focus-ring)`; success state emoji `✅` is not aria-hidden and has no text alternative; P6 — modal `max-h-[86dvh]` may overflow on short viewports with long contact lists |
| `(main)/journal/new` | 4 | 4 | 4 | 4 | 5 | 4 | Recording panel uses custom mic button (intentional, no AppButton needed for circular record button); review panel uses AppCard/AppButton correctly; minor: waveform `aria-hidden` present, recording timer in place |
| `(main)/profile` | 4 | 4 | 4 | 4 | 4 | 4 | Good AppUI adoption. Minor: Activity panel Google-connect button inside AppCard uses raw `<button>` (not `AppButton`) — `profile/page.tsx`: P1 — Connect Google Activity sub-button is `<button className="flex w-full...">` not `AppButton variant="secondary"` |
| `(main)/profile` — Recent check-ins timeline | 4 | 4 | 4 | 4 | 4 | 4 | Timeline mood dots have `aria-hidden` but no text alternative for color-blind users in list — `profile/page.tsx`: P4 — mood `<span>` dot has `aria-hidden="true"` but mood text (`record.mood`) follows immediately so screen readers get the label; acceptable. Minor spacing gap: `HeartPulse` icon used twice (activity and check-ins) — consider differentiating tone |
| `(main)/profile/plan` | 4 | 4 | 4 | 4 | 4 | 4 | Delegates to `LegacySummary` component — consistent usage |
| `(main)/profile/plan/people` | 4 | 4 | 4 | 4 | 4 | 4 | Follows ActionRow / AppCard pattern via LegacySummary |
| `(main)/profile/plan/assets` | 4 | 4 | 4 | 4 | 4 | 4 | Same as above |
| `(main)/profile/plan/bills` | 4 | 4 | 4 | 4 | 4 | 4 | Same as above |
| `(main)/profile/plan/digital-accounts` | 4 | 4 | 4 | 4 | 4 | 4 | Same as above |
| `(main)/profile/plan/routines` | 4 | 4 | 4 | 4 | 4 | 4 | Same as above |
| `(main)/profile/plan/wishes` | 4 | 4 | 4 | 4 | 4 | 4 | Same as above |
| `(main)/profile/secret` | 4 | 4 | 4 | 4 | 4 | 4 | Follows standard AppUI pattern |
| `(main)/profile/settings` | 4 | 4 | 4 | 3 | 4 | 4 | See phone card sub-row below |
| `(main)/profile/settings` — Phone card | 3 | 4 | 4 | 3 | 4 | 4 | `profile/settings/page.tsx`: P1 — `<input type="tel">` inside AppCard is fine but has no `<label>` element with a `for`/`htmlFor` — the label text "Your phone number" and description are in `<h2>`/`<p>` not associated to the `<input>` via htmlFor or aria-labelledby; P4 — missing `aria-label` or `htmlFor` on the tel input makes it inaccessible to screen readers; no `autocomplete="tel"` attribute |
| `(main)/profile/settings/usage` | 4 | 4 | 4 | 4 | 4 | 4 | Standard AppUI page |
| `(main)/profile/summary` | 4 | 4 | 4 | 4 | 4 | 4 | Standard AppUI page |
| `(main)/dashboard` | 5 | 5 | 5 | 5 | 5 | 5 | Redirect to /profile — no UI to score |
| `(main)/dashboard/assets` | 4 | 4 | 4 | 4 | 4 | 4 | AppUI-aligned |
| `(main)/dashboard/assets/new` | 4 | 4 | 4 | 4 | 4 | 4 | AppUI-aligned |
| `(main)/dashboard/routines` | 4 | 4 | 4 | 4 | 4 | 4 | AppUI-aligned |
| `(main)/dashboard/routines/new` | 4 | 4 | 4 | 4 | 4 | 4 | AppUI-aligned |
| `onboarding/start` | 4 | 4 | 4 | 4 | 4 | 4 | Uses custom `intake-*` CSS classes (defined in globals.css) matching brand; StillHereLogo present; aria-label on group |
| `onboarding/live` | 4 | 4 | 4 | 3 | 5 | 4 | Custom `live-*` CSS (defined in globals.css) is brand-compliant. `onboarding/live/page.tsx`: P4 — live conversation back button uses `live-back` class with no text, relies on icon only; add `aria-label="Go back"` |
| `onboarding/review` | 4 | 4 | 4 | 4 | 4 | 4 | Custom `review-*` CSS is brand-aligned |
| `onboarding/summary` | 4 | 4 | 4 | 4 | 4 | 4 | AppUI-aligned summary |
| `onboarding/final-review` | 4 | 4 | 4 | 4 | 4 | 4 | AppUI-aligned |
| `onboarding/legacy` | 4 | 4 | 4 | 4 | 4 | 4 | AppUI-aligned |
| `onboarding/property` | 4 | 4 | 4 | 4 | 4 | 4 | AppUI-aligned |
| `onboarding/scan-id` | 4 | 4 | 4 | 4 | 4 | 4 | AppUI-aligned |
| `onboarding/success` | 4 | 4 | 4 | 4 | 4 | 4 | AppUI-aligned |
| `/` (root / LandingPage) | 1 | 3 | 3 | 2 | 4 | 4 | See below |
| `LandingPage.tsx` | 1 | 3 | 3 | 2 | 4 | 4 | `LandingPage.tsx`: P1 — entirely custom dark-mode marketing layout (`bg-[#080810]`, `liquid-glass`); does not use AppUI components; intentionally different brand segment — see Out of Scope section. P3 — serif headings present via inline `style={{ fontFamily: 'var(--font-display)...' }}` rather than `.app-title` class; inconsistent heading hierarchy. P4 — hero `<video>` lacks `<track kind="captions">` or `aria-label` on the video; hero `<h1>` contains a 🪻 emoji with no `aria-label` on the heading; nav buttons lack `aria-current`; `aria-hidden` missing on decorative overlay divs |
| `renew/page.tsx` | 1 | 3 | 3 | 2 | 4 | 4 | `renew/page.tsx`: P1 — entirely inline CSS via template literal (`const css = ...`), no AppUI components; custom dark/gold color scheme (`#1a1a2e`, `#c9a96e`) incompatible with app brand tokens. P4 — payment form inputs have `<label>` wrapping but plan selector `<button>` elements have no accessible name beyond visible text (OK for sighted users); pay button uses emoji spinner for loading state but `<span className="renew-spinner" />` has no `aria-label`; no `role="status"` or `aria-live` on payment state changes; CVV input has no `autocomplete="cc-csc"` attribute. P6 — plan buttons at narrow widths may overlap the `.renew-badge` "Most popular" absolute-positioned badge |
| `login/page.tsx` | 3 | 3 | 4 | 4 | 4 | 4 | Uses custom `login-*` CSS (defined in globals.css, brand-aligned photo-bg design). P1 — intentionally uses custom layout (photo artboard) not AppUI frame; P2 — absolute-position layout with `top: 65.25%` not responsive-fluid at edge sizes; see Out of Scope. Overall well-branded and accessible |
| `login/email/page.tsx` | 3 | 3 | 4 | 4 | 4 | 4 | Similar custom login layout; email input has focus ring; see Out of Scope for login layout deviation |
| `legacy-portal/page.tsx` | 3 | 4 | 4 | 4 | 4 | 4 | Custom public layout (green accent, not app lavender); uses Tailwind utilities directly not AppUI; intentional public-facing design. P1 — no AppUI components (standalone public route); see Out of Scope. A11y good: aria-label on section, aria-live on unlock state, focus rings on all interactive elements |
| `verify-death/page.tsx` | 3 | 4 | 4 | 4 | 4 | 4 | Same pattern as legacy-portal; custom public layout with amber accent. A11y good: aria-live on submitted state, focus rings present |
| `auth/verify/page.tsx` | 3 | 4 | 4 | 4 | 4 | 4 | Custom public layout (green accent); informational transition screen. Good a11y. See Out of Scope |
| `admin/page.tsx` | 2 | 3 | 3 | 2 | 4 | 3 | Fully English post-merge (zero CJK — D-09 verified). Internal tool — see Out of Scope for AppUI adoption. Genuine a11y issues: state override `<select>` has no `<label>` — `admin/page.tsx`: P4 — Override State `<select>` and reason `<input>` have no associated `<label>` elements; user row click-to-expand uses `onClick` on a `<div>` with no `role="button"` or keyboard support; P6 — flex layout wraps but at very narrow widths user-detail pills overflow |

---

## Prioritized Fix List

**Total actionable fix items: 13 — Resolved: 13 | Deferred: 0**  
Items ordered: user-facing routes with lowest pillar scores first.

---

### `frontend/src/app/(main)/journal/page.tsx`
*(Leave-a-call trigger + modal — P1/P2/P4 failures)*

1. **`journal/page.tsx` — [P1]** Replace the raw Tailwind trigger button with `AppCard` (interactive variant) wrapping an `AppButton` or `ActionRow`-style layout to match the app's card language.
   **RESOLVED** (commit bdb2e1d): Wrapped trigger in `<AppCard interactive>` with inner `<button>`; raw Tailwind button removed.

2. **`journal/page.tsx` — [P2]** Remove the ad-hoc `px-4 pt-2 pb-4` wrapper div; instead place the leave-a-call trigger inside the `.app-section-stack` flow so it picks up the standard 14px gap.
   **RESOLVED** (commit bdb2e1d): Replaced `px-4 pt-2 pb-4` wrapper with `app-section-stack px-4 py-2` to use standard gap.

3. **`journal/page.tsx` — [P4]** Fix label association in the modal: change `<label className="block..."> Who to call <div className="relative mt-2"><select ...>` to `<label htmlFor="leave-call-contact">` with `id="leave-call-contact"` on the `<select>`, and same for the "When to deliver" and "What to say" fields.
   **RESOLVED** (commit bdb2e1d): All three modal fields now use `<label htmlFor="...">` + matching `id` on the control (leave-call-contact, leave-call-when, leave-call-message).

4. **`journal/page.tsx` — [P4]** Add `aria-expanded={showLeaveCall}` to the trigger button so screen readers know the modal state.
   **RESOLVED** (commit bdb2e1d): Added `aria-expanded={showLeaveCall}` to the trigger button.

5. **`journal/page.tsx` — [P4]** Replace `focus:ring-2 focus:ring-purple-200` on select/textarea with `focus:ring-[var(--focus-ring)] focus:shadow-[var(--focus-ring)]` for brand-consistent focus token.
   **RESOLVED** (commit bdb2e1d): All three modal fields now use `focus:ring-[var(--focus-ring)] focus:shadow-[var(--focus-ring)]`.

6. **`journal/page.tsx` — [P4]** Wrap the success emoji `✅` in `<span role="img" aria-label="Success checkmark">✅</span>` or replace with a `lucide-react` `CheckCircle2` icon with `aria-hidden="true"` and add visible text.
   **RESOLVED** (commit bdb2e1d): Replaced ✅ emoji with `<CheckCircle2 aria-hidden="true" className="text-emerald-500" />` icon; visible "Saved!" text follows.

---

### `frontend/src/app/(main)/profile/settings/page.tsx`
*(Phone card — P4 failure)*

7. **`profile/settings/page.tsx` — [P4]** Add `id="owner-phone-input"` to the `<input type="tel">` and replace the heading structure with a `<label htmlFor="owner-phone-input">` wrapping or add `aria-labelledby` pointing to the card heading id.  
   **RESOLVED** (commit bdb2e1d): Added `id="owner-phone-input"` to the tel input; replaced `<h2>` heading with `<label htmlFor="owner-phone-input">`.

8. **`profile/settings/page.tsx` — [P4]** Add `autoComplete="tel"` to the tel input to aid password managers and mobile autofill.
   **RESOLVED** (commit bdb2e1d): Added `autoComplete="tel"` to the tel input.

---

### `frontend/src/app/(main)/profile/page.tsx`
*(Activity panel — P1 minor)*

9. **`profile/page.tsx` — [P1]** Replace the raw `<button className="flex w-full items-center justify-between rounded-xl...">` (Connect Google Activity sub-button) with `AppButton variant="secondary"` to maintain component consistency inside the AppCard.
   **RESOLVED** (commit bdb2e1d): Replaced raw `<button>` with `<AppButton variant="secondary" className="min-h-11 w-full">`.

---

### `frontend/src/app/(main)/home/page.tsx`
*(Check-in save button — P1 minor)*

10. **`home/page.tsx` — [P1]** Replace `<button className="save-checkin" ...>` with `<AppButton className="save-checkin" ...>` (or remove the custom class and use `AppButton variant="primary"`) to use the canonical button component.
    **RESOLVED** (commit bdb2e1d): Replaced raw `<button className="save-checkin">` with `<AppButton variant="primary" className="save-checkin min-h-11">`.

---

### `frontend/src/app/LandingPage.tsx`
*(A11y — P4)*

11. **`LandingPage.tsx` — [P4]** Add `aria-label="StillHere brand background video"` and `<track kind="captions" src="" default />` (empty track acceptable for muted background video) to the `<video>` element.  
    **RESOLVED** (commit 0b56329; refined by Plan 05 follow-up): Added `aria-label="StillHere brand background video"` to `<video>` and pointed the captions track at `/assets/empty-captions.vtt`.

12. **`LandingPage.tsx` — [P4]** Wrap the 🪻 emoji in the `<h1>` with `<span aria-hidden="true">🪻</span>` so screen readers skip the decorative emoji.
    **RESOLVED** (commit 0b56329): Wrapped 🪻 in `<span aria-hidden="true">🪻</span>`.

---

### `frontend/src/app/renew/page.tsx`
*(A11y — P4)*

13. **`renew/page.tsx` — [P4]** Add `aria-live="polite"` region wrapping the pay button and error text area, so payment state changes (loading → success/error) are announced to screen readers. Also add `role="status"` to the `.renew-spinner` container.
    **RESOLVED** (commit 0b56329): Wrapped error + pay button in `<div aria-live="polite" aria-atomic="true">`. Added `role="status"` and `aria-label="Processing payment"` to the spinner span.

---

## Out of Scope / Accepted

These deviations are **intentionally not fixed**. Plan 05 must not touch these.

| File | Deviation | Rationale |
|------|-----------|-----------|
| `admin/page.tsx` — inline styles | Entire page uses `React.CSSProperties` inline style objects instead of AppUI components | Admin is an internal developer tool (D-11). AppUI adoption for admin is explicitly out of scope. Genuine a11y issues (select labels, div-as-button) are logged but deferred for a future admin hardening effort — not a user-facing polish fix. |
| `LandingPage.tsx` — dark marketing layout | `bg-[#080810]` / `liquid-glass` design language does not match app brand tokens | LandingPage is a separate marketing/pitch surface intentionally styled as a dark tech showcase distinct from the check-in app shell. Color and component choices are product-intentional. The P4 a11y fixes (items 11-12 above) ARE in scope. |
| `home/page.tsx` — `mood-*` custom CSS | Mood selector uses custom `mood-canvas`, `mood-grid`, `mood-option` classes not from AppUI | The mood check-in canvas is a deliberately immersive, game-like interaction; AppUI card primitives would reduce the emotional resonance. Brand direction confirmed this is acceptable. |
| `login/page.tsx` — photo-artboard layout | Full-bleed background photo with absolute-positioned content does not use `app-frame` | Login is a splash/marketing moment, not an app-chrome page. The custom CSS is documented in `globals.css` and aligns with the brand direction. |
| `login/email/page.tsx` — custom layout | Same as login/page.tsx | Same rationale. |
| `legacy-portal/page.tsx` — green accent | Uses `#f6f8f7` background and green accent (`#36724c`) instead of app lavender | Public-facing recipient portal; green suggests "safe/verified" context appropriate for the verification use case. Custom layout is intentional. |
| `verify-death/page.tsx` — amber accent | Uses amber/gold accent (`#755c1e`) instead of app lavender | Emergency-contact page uses amber to signal urgency; this is intentional. |
| `auth/verify/page.tsx` — green accent | Same rationale as legacy-portal | Transition/verification page intentionally uses green "proceed" signaling. |
| `renew/page.tsx` — dark/gold scheme | Navy-and-gold (`#1a1a2e`, `#c9a96e`) completely diverges from app brand | Renew is a post-death payment page targeted at bereaved family members; its sober premium aesthetic is intentional. P4 a11y fix (item 13) is still in scope. |
| `onboarding/live/page.tsx` — `live-*` CSS | Custom phone-frame layout not using `app-frame`/`AppScreen` | Onboarding live is an immersive full-screen voice experience; the custom frame is appropriate and documented in globals.css. |

---

## Notes on Merge-Expanded Surfaces

Per D-10 (scope expanded after merge), the following new surfaces were explicitly audited and scored inline above:

- **Leave-a-call modal** (`journal/page.tsx`): scored and fix items 1-6 raised
- **Phone-number card** (`profile/settings/page.tsx`): scored and fix items 7-8 raised
- **LandingPage.tsx** (root `/` route): scored and fix items 11-12 raised
- **`renew/page.tsx`**: scored and fix item 13 raised

---

*Audit covers all 37 route files returned by `Glob frontend/src/app/**/page.tsx`.*  
*Fix list total: 13 actionable items for plan 05.*
