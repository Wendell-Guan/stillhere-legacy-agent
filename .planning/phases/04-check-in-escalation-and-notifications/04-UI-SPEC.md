---
phase: 4
slug: check-in-escalation-and-notifications
status: draft
shadcn_initialized: false
preset: none
created: 2026-06-06
---

# Phase 4 — UI Design Contract: Check-in, Escalation, and Notifications

> Visual and interaction contract for Phase 4. This spec ensures consistency across the liveness loop, emergency verification, and simulation interfaces.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | Tailwind CSS v4 (CSS-first) |
| Preset | not applicable |
| Component library | Manual (Standardized Tailwind classes) |
| Icon library | lucide-react |
| Font (Sans) | Inter (Variable: `--font-inter`) |
| Font (Serif) | Georgia / Display (Variable: `--font-display`) |

---

## Spacing Scale

Based on the 8pt scale defined in `globals.css`:

| Token | Value | Usage |
|-------|-------|-------|
| `--space-xs` | 4px | Icon gaps, inline padding, tight lists |
| `--space-sm` | 8px | Compact element spacing, button inner padding |
| `--space-md` | 16px | Default element spacing, card padding |
| `--space-lg` | 24px | Section padding, container gutters |
| `--space-xl` | 32px | Layout gaps, header-to-content spacing |
| `3xl` | 64px | Page-level top/bottom margins |

---

## Typography

| Role | Class / Variable | Size | Weight | Line Height |
|------|------------------|------|--------|-------------|
| **Display** | `.font-serif` / `text-3xl` | 28px | 600 | 1.1 |
| **Heading** | `.font-serif` / `text-2xl` | 24px | 600 | 1.2 |
| **Subhead** | `.font-sans` / `text-lg` | 18px | 600 | 1.3 |
| **Body** | `.font-sans` / `text-base` | 16px | 400 | 1.5 |
| **Label** | `.font-sans` / `text-sm` | 14px | 600 | 1.4 |
| **Muted** | `.font-sans` / `text-sm` | 14px | 400 | 1.5 |

---

## Color Contract

Follows the 60/30/10 split using project tokens:

| Role | Variable | Value | Usage |
|------|----------|-------|-------|
| **Dominant** | `--background` | `#fffaf4` | Page background |
| **Secondary**| `--surface` | `#fbf2e7` | Navigation, layout frame background |
| **Surface Strong** | `--surface-strong` | `#ffffff` | Primary cards, content area |
| **Foreground**| `--ink` | `#111c27` | Primary text, headings |
| **Muted** | `--muted` | `#56616c` | Secondary text, placeholders |
| **Accent** | `--accent` | `#8751b5` | Buttons, active icons, status highlights |
| **Success** | `emerald-600` | `#059669` | Healthy state, successful check-in |
| **Warning** | `amber-600` | `#d97706` | Missed state, warnings |
| **Danger** | `red-600` | `#dc2626` | Escalated state, destructive actions |

---

## Escalation State Visuals (Dashboard Card)

The liveness health card on the dashboard must transform based on the `escalation_state`:

| State | Visual Theme | Icon | Copy Hint |
|-------|--------------|------|-----------|
| `healthy` | `bg-emerald-50 border-emerald-200 text-emerald-700` | `HeartPulse` | "Check-in health is Healthy" |
| `missed` | `bg-amber-50 border-amber-200 text-amber-700` | `Clock` | "Check-in Missed (Window Closed)" |
| `strong_reminder` | `bg-orange-50 border-orange-200 text-orange-700` | `BellRing` | "Action Required: Reminder Sent" |
| `contact_pending` | `bg-blue-50 border-blue-200 text-blue-700` | `Users` | "Verifying with Emergency Contacts" |
| `contact_verified` | `bg-purple-50 border-purple-200 text-purple-700` | `ShieldCheck` | "Identity Verified (Escalation Active)" |
| `delivery_ready` | `bg-red-50 border-red-200 text-red-700` | `LockKeyhole` | "Ready for Delivery (Locked)" |

---

## Interaction Contracts

### 1. Check-In Flow (`/home`)
- **Action**: Tap `Save check-in` button.
- **Visuals**: Disable button, show `Loader2` (lucide) spinner.
- **Transition**: On success, show brief "Check-in saved" toast/message and remain on `/home`. Do not route to `/journal`; Journal is a standalone owner-authored record feature.

### 2. Emergency Verification (`/verify-status/[token]`)
- **Layout**: Center-aligned single card (max-width 400px).
- **Security**: Card shows `Owner Name` and `Contact Relationship` only. No private data.
- **Form Elements**:
    - Radio Group (Vertical): "User is safe", "Unable to confirm", "Needs escalation".
    - Textarea: "Additional notes (Optional)".
    - Button: "Submit Verification".
- **Success State**: "Verification submitted. Thank you for helping keep StillHere secure." (No further navigation possible).

### 3. Notification Settings (`/profile/settings`)
- **Sections**:
    - **Check-In Reminders**: Toggle switches for Push (FCM) and Email.
    - **Escalation Schedule**: Read-only display of "Daily Window" (e.g., 8:00 PM) and "Reminder Threshold" (e.g., 2 hours after window).
    - **Emergency Contacts**: List of configured contacts with verification status badge.

### 4. Simulation Interface (`/dev/escalation-sim`)
- **Warning Bar**: Red sticky top bar: "DEMO MODE: Simulated State Controls".
- **Controls**: Grid of buttons representing every state transition (e.g., "Force Missed", "Force Contact Pending").
- **Evidence Log**: Scrollable list of notification attempts (Channel, Timestamp, Status).

---

## Copywriting Contract

| Key | Value |
|-----|-------|
| **Home CTA** | "Save check-in" |
| **Home Subtext** | "Your check-in health will be updated. Journal entries stay separate." |
| **Dashboard Next Check-in** | "Next expected check-in: {timestamp}" |
| **Verification Page Title** | "Status Verification" |
| **Verification Instruction**| "{OwnerName} has missed their scheduled check-in. As an emergency contact, please verify their status." |
| **Empty Settings** | "No notification preferences set. Defaults: Email + Push enabled." |
| **Destructive Action** | "Are you sure you want to trigger a manual escalation? This will immediately notify your emergency contacts." |

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | none | not required |

---

## Checker Sign-Off

- [ ] Dimension 1 Copywriting: PENDING
- [ ] Dimension 2 Visuals: PENDING
- [ ] Dimension 3 Color: PENDING
- [ ] Dimension 4 Typography: PENDING
- [ ] Dimension 5 Spacing: PENDING
- [ ] Dimension 6 Registry Safety: PASS (none used)

**Approval Status:** `draft`
