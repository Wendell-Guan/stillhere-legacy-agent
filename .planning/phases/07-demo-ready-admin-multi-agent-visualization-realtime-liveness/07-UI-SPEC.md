---
status: approved
reviewed_at: 2026-06-09T00:00:00Z
---

# UI Specification: Phase 07 - Demo-ready admin multi-agent visualization

## 1. Design System State
- **Library:** Custom Tailwind + AppUI Primitives (no shadcn/components.json)
- **Source:** Pre-populated from `Documents/UI_SPEC.md`
- **Component Registry:** None

## 2. Layout & Spacing
- **Scale:** 8-point scale (4, 8, 16, 24, 32, 48, 64). Exception: 4px for log item spacing.
- **Container:** Unlike the constrained 430px mobile frame for the owner app, `/admin` must use a wide desktop layout (e.g., `max-w-7xl` or full viewport width with padding) to accommodate multi-panel dashboards.
- **Layout Pattern:** 
  - Left column or top row: State-machine map (visual nodes).
  - Right column or bottom row: Split between operator controls and live audit feed.
- **Focal Point:** The State-machine map (visual nodes) is the primary visual anchor of the admin screen.

## 3. Typography
- **Families:** Inter (Body) / Playfair Display (Headers)
- **Sizes:** 
  - 12px (logs/metadata)
  - 14px (standard body)
  - 16px (labels/controls)
  - 24px (panel headers)
- **Weights:** 400 (regular), 600 (semibold)
- **Line Heights:** 1.5 (body), 1.2 (headings)

## 4. Color & Theming
- **Dominant (60%):** `--background` (`#fffaf4`) for the main admin page background.
- **Secondary (30%):** `--surface-strong` (`#ffffff`) for log cards, node containers, and control panels.
- **Accent (10%):** `--accent` (`#8751b5`) reserved for active state machine nodes, live update pulses, and primary driver buttons.
- **Semantic Status (Crucial for Admin):** 
  - Success/Healthy: Green (`text-emerald-600` / `bg-emerald-50`)
  - Warning/Transitioning: Amber (`text-amber-600` / `bg-amber-50`)
  - Error/Failed: Red (`text-red-600` / `bg-red-50`)
  - Inactive/Sleeping: `--muted` (`#56616c`)

## 5. Copywriting & Content
- **Primary CTA:** "Trigger [Event]" (e.g., "Trigger Missed Check-in", "Trigger Liveness Escalate")
- **Empty State:** "No agent activity logged. Waiting for events..." (displayed in the log feed when empty).
- **Error State:** "Connection to audit feed lost. Retrying..."
- **Destructive Actions:** "Reset Escalate State" / "Purge Demo Data". Must require an explicit inline confirmation state to avoid accidental clicks during demos.

## 6. Components
- **Existing:** Re-use `AppButton`, `AppCard`, `IconBadge` from `frontend/src/components/AppUI.tsx` where possible. Note: Do not wrap the admin UI in `AppScreen`'s mobile-constrained `.app-frame`.
- **New Required Components:**
  - `StateMachineMap`: Visual graph or pipeline showing agent status.
  - `AgentNode`: Individual visual node showing name, current state, and last active timestamp.
  - `LiveLogFeed`: Fixed-height, auto-scrolling container displaying `audit_logs` entries.
  - `OperatorControls`: Panel of buttons triggering backend demo/admin endpoints.

## 7. Registry Safety Gate
- **Status:** Passed (Not applicable; no third-party registries used).