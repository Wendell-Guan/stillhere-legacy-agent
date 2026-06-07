# StillHere — Sitemap

本文档定义当前代码库已经实现的页面结构与路由动线。来源为
`frontend/src/app/**/page.tsx`、`frontend/src/app/(main)/layout.tsx`、以及
当前存在的后端文件。`frontend_deprecated/` 与 `node_modules/` 不计入当前站点。

```
[ StillHere Current Sitemap ]
│
├── 0. Entry
│   └── /  ─────────────── redirect ───────────────> /login
│
├── 1. Public & Auth
│   ├── /login
│   │   ├── Continue with Google ──────────────────> /onboarding/live
│   │   ├── Sign in with Email ────────────────────> /login/email
│   │   └── Forgot password ───────────────────────> # (placeholder)
│   ├── /login/email
│   │   ├── Back ──────────────────────────────────> /login
│   │   └── Submit ────────────────────────────────> /onboarding/live
│   └── /auth/verify
│       ├── Back to sign in ───────────────────────> /login
│       ├── Continue to check-in ──────────────────> /home
│       └── Review setup status ───────────────────> /dashboard
│
├── 2. Onboarding
│   ├── /onboarding/live
│   │   ├── Back ──────────────────────────────────> /login
│   │   └── Pause to send ─────────────────────────> /onboarding/review
│   ├── /onboarding/review
│   │   ├── Back ──────────────────────────────────> /onboarding/live
│   │   ├── Edit later ────────────────────────────> /onboarding/legacy
│   │   └── Save family ───────────────────────────> /onboarding/legacy
│   ├── /onboarding/legacy
│   │   ├── Back ──────────────────────────────────> /onboarding/review
│   │   └── Pause to send ─────────────────────────> /onboarding/property
│   ├── /onboarding/property
│   │   ├── Back ──────────────────────────────────> /onboarding/legacy
│   │   ├── Skip for now ──────────────────────────> /onboarding/summary
│   │   └── Save & continue ───────────────────────> /onboarding/summary
│   ├── /onboarding/summary
│   │   ├── Back ──────────────────────────────────> /onboarding/property
│   │   ├── Edit details ──────────────────────────> /onboarding/legacy
│   │   ├── Add more ──────────────────────────────> /onboarding/review
│   │   └── Save & finish ─────────────────────────> /onboarding/success
│   └── /onboarding/success
│       ├── Go to Daily Check-in ──────────────────> /home
│       └── I'll add more later ───────────────────> /home
│
├── 3. Main App Shell (bottom nav)
│   │
│   ├── Bottom Nav
│   │   ├── Check-in ──────────────────────────────> /home
│   │   ├── Journal ───────────────────────────────> /journal
│   │   └── Profile ───────────────────────────────> /profile
│   │
│   ├── 3.1 Check-in
│   │   ├── /home
│   │   │   ├── Mood radio group: Calm / Hopeful / Tired / Grateful
│   │   │   └── Save check-in
│   │   │       └── local saved mood message
│   │   └── /journal
│   │       ├── Cancel ────────────────────────────> /home
│   │       ├── Simulated voice recording/review
│   │       ├── Routine phrase opens local modal
│   │       └── Save draft ────────────────────────> local saved state
│   │
│   ├── 3.2 Dashboard
│   │   ├── /dashboard
│   │   │   ├── Demo setup/liveness data
│   │   │   ├── Add emergency contact ─────────────> /profile
│   │   │   ├── Add protected assets ──────────────> /dashboard/assets
│   │   │   ├── Set recipient unlock phrase ───────> /profile/secret
│   │   │   └── Check reminder settings ───────────> /profile/settings
│   │   ├── /dashboard/assets
│   │   │   ├── Back ──────────────────────────────> /dashboard
│   │   │   └── Add New Asset ─────────────────────> /dashboard/assets/new
│   │   ├── /dashboard/assets/new
│   │   │   ├── Back ──────────────────────────────> /dashboard/assets
│   │   │   └── Save Asset ────────────────────────> /dashboard/assets
│   │   ├── /dashboard/routines
│   │   │   ├── Back ──────────────────────────────> /dashboard
│   │   │   └── Create New Routine ────────────────> /dashboard/routines/new
│   │   └── /dashboard/routines/new
│   │       ├── Back ──────────────────────────────> /dashboard/routines
│   │       └── Schedule Routine ──────────────────> /dashboard/routines
│   │
│   └── 3.3 Profile
│       ├── /profile
│       │   ├── LLM API usage card ────────────────> /profile/settings/usage
│       │   ├── Agent persona toggle ──────────────> local state
│       │   ├── Emergency contact demo add ────────> local state
│       │   ├── Disconnection thresholds summary
│       │   ├── My legacy plan ────────────────────> /profile/summary
│       │   ├── Recipient unlock phrase ───────────> /profile/secret
│       │   └── Account settings ──────────────────> /profile/settings
│       ├── /profile/summary
│       │   ├── Back ──────────────────────────────> /profile
│       │   ├── Done ──────────────────────────────> /profile
│       │   └── Edit cards ────────────────────────> onboarding setup surfaces and /journal
│       ├── /profile/secret
│       │   ├── Back ──────────────────────────────> /profile
│       │   └── Update Phrase ─────────────────────> local button
│       ├── /profile/settings
│       │   ├── Back ──────────────────────────────> /profile
│       │   ├── Language selector ─────────────────> local control
│       │   ├── Daily Reminders toggle ────────────> local control
│       │   ├── Billing & API Quota ───────────────> /profile/settings/usage
│       │   └── Sign Out ──────────────────────────> /login
│       └── /profile/settings/usage
│           └── Back ──────────────────────────────> /profile/settings
│
├── 4. Verification & Recipient Surfaces
│   ├── /verify-death
│   │   ├── Back to sign in ───────────────────────> /login
│   │   └── Submit simulated verification ─────────> local locked-state result
│   ├── /legacy-portal
│   │   ├── Back to sign in ───────────────────────> /login
│   │   └── Unlock scoped demo preview ────────────> local benign preview
│
└── 5. Backend API
    └── No backend implementation is currently present in this checkout
```

## Route Index

| Route | Module | Current implementation |
| --- | --- | --- |
| `/` | Entry | Redirects to `/login`. |
| `/login` | Public & Auth | Branding, Google CTA to onboarding, email CTA to `/login/email`. |
| `/login/email` | Public & Auth | Email/password form; submit routes to `/onboarding/live`. |
| `/auth/verify` | Public & Auth | Account verification placeholder; no private legacy unlock. |
| `/onboarding/live` | Onboarding | Live conversation prototype with transcript, extraction chips, waveform, and next step to review. |
| `/onboarding/review` | Onboarding | Editable important-people review. |
| `/onboarding/legacy` | Onboarding | Legacy/document collection conversation. |
| `/onboarding/property` | Onboarding | Editable property details form. |
| `/onboarding/summary` | Onboarding | Compatibility view for the shared My Legacy Plan summary; save finishes onboarding. |
| `/onboarding/success` | Onboarding | Completion screen linking to `/home`. |
| `/home` | Main App | Daily mood check-in; save action updates local saved mood message. |
| `/journal` | Main App | Voice journal simulation with review-only transcript and routine modal. |
| `/dashboard` | Main App | Setup readiness, missing tasks, demo liveness state, locked delivery notice. |
| `/dashboard/assets` | Main App | Demo asset list and product disclaimer. |
| `/dashboard/assets/new` | Main App | New asset form; simulated save returns to asset list. |
| `/dashboard/routines` | Main App | Demo social routines list. |
| `/dashboard/routines/new` | Main App | New routine form; simulated save returns to routines list. |
| `/profile` | Main App | Legacy setup hub with API usage card, persona toggle, contact demo, thresholds, and setup links. |
| `/profile/summary` | Main App | Canonical My Legacy Plan summary for people, documents, property, accounts, subscriptions, and wishes. |
| `/profile/secret` | Main App | Recipient unlock phrase screen. |
| `/profile/settings` | Main App | Language, reminders, billing/API quota link, sign out. |
| `/profile/settings/usage` | Main App | LLM API token usage, budget breakdown, and recent AI calls. |
| `/verify-death` | Verification | Public simulated contact verification; delivery remains locked. |
| `/legacy-portal` | Recipient | Public scoped demo preview; no passwords or private secrets. |

## API Index

No backend implementation is currently present in this checkout, and the current
frontend does not call backend endpoints.
