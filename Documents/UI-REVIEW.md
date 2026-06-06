# Phase Retroactive — UI Review

**Audited:** 2024-05-24
**Baseline:** UI_SPEC.md
**Screenshots:** Captured

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 2/4 | Hardcoded user name ("Wendell") and date in `HomePage`. |
| 2. Visuals | 3/4 | Good visual hierarchy, but lacks accessible focus outlines. |
| 3. Color | 1/4 | Over 80 instances of hardcoded hex/rgba values ignoring CSS variables. |
| 4. Typography | 1/4 | Highly fragmented font sizes (14+ distinct values) bypassing Tailwind utilities. |
| 5. Spacing | 1/4 | Arbitrary padding/margin values in `globals.css` instead of a Tailwind scale. |
| 6. Experience Design | 1/4 | Complete absence of loading states, error boundaries, or true empty states. |

**Overall: 9/24**

---

## Top 3 Priority Fixes

1. **Refactor Colors to Use CSS Variables** — Ensures brand consistency and themeing — Replace hardcoded hex colors (e.g., `#111a45`, `#6e7488`, `#fff`) in `globals.css` with the `--ink`, `--muted`, and `--background` variables defined in the UI specification.
2. **Standardize Typography & Spacing with Tailwind** — Prevents visual inconsistencies — Remove arbitrary `font-size`, `padding`, and `margin` (e.g., `48px`, `28px`, `96px`) from `globals.css` and migrate styles to standard Tailwind utility classes directly in the `.tsx` components.
3. **Implement Dynamic Data & State Handling** — Makes the application functional and safe — Replace hardcoded strings ("Wendell", "Friday, June 5") with dynamic state, and add `isLoading` and error states to primary interactions like the "Save check-in" button.

---

## Detailed Findings

### Pillar 1: Copywriting (2/4)
- **HomePage (`app/(main)/home/page.tsx:53`)**: Hardcoded "Good evening, Wendell" and "Friday, June 5". These should be dynamically generated.
- The tone of the static copy matches the UI specification well, but lacks dynamic feedback paths.

### Pillar 2: Visuals (3/4)
- Clear focal points for mood selection and sign-in functionality.
- Good use of gradients and textures as defined in the spec.
- Focus states are handled via custom shadows, but standard accessibility focus rings are explicitly removed (`outline: none`), which could impact screen reader and keyboard navigation without robust custom backups.

### Pillar 3: Color (1/4)
- Found 83 instances of hardcoded colors in `globals.css` via grep analysis.
- Despite defining core variables like `--background`, `--foreground`, `--ink`, and `--muted`, the codebase relies on hardcoded equivalents.
- For example, `.checkin-greeting h1` uses `color: #111a45` instead of `var(--ink)`. The background uses `#fff` instead of `#fbf2e7`.

### Pillar 4: Typography (1/4)
- Font families match the UI specification (`var(--font-inter)` and `var(--font-display)`).
- Found 14 distinct font-size declarations across `globals.css` (e.g., `12px`, `15px`, `17px`, `19px`, `27px`, `29px`, `31px`, plus several `clamp()` functions).
- Bypasses Tailwind's typographic scale entirely.

### Pillar 5: Spacing (1/4)
- Ample use of whitespace matches the application's intended calm atmosphere.
- However, spacing is completely arbitrary. Values like `padding: 48px 28px 0;`, `margin-top: 34px;`, and `margin-top: 96px;` are hardcoded in `globals.css`.
- The developer opted to build monolithic vanilla CSS classes instead of utilizing Tailwind CSS's predefined spacing scale.

### Pillar 6: Experience Design (1/4)
- Minimal state changes for saving a check-in are present, but there is zero handling for network latency or failures.
- No `isLoading`, `pending`, or `Spinner` components were found in the codebase.
- No error boundaries or fallback states exist for failure conditions.

---

## Files Audited
- `frontend/src/app/globals.css`
- `frontend/src/app/login/page.tsx`
- `frontend/src/app/(main)/home/page.tsx`
- `frontend/src/app/(main)/layout.tsx`
- `frontend/src/app/page.tsx`
- `Documents/UI_SPEC.md`