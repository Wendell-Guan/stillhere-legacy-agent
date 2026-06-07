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
│   │   ├── Continue with Google ──────────────────> Firebase Google sign-in
│   │   ├── Sign in with Email ────────────────────> /login/email
│   │   └── Forgot password ───────────────────────> # (placeholder)
│   ├── /login/email
│   │   ├── Back ──────────────────────────────────> /login
│   │   └── Submit ────────────────────────────────> Firebase sign-in/sign-up
│   └── /auth/verify
│       ├── Back to sign in ───────────────────────> /login
│       ├── Continue to check-in ──────────────────> /home
│       └── Review legacy plan ────────────────────> /profile/plan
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
│   ├── 3.1 Check-in & Journal
│   │   ├── /home
│   │   │   ├── Mood radio group: Calm / Hopeful / Tired / Grateful
│   │   │   └── Save check-in
│   │   │       └── local saved mood message
│   │   └── /journal
│   │       ├── Date-sorted journal list
│   │       └── Create journal entry ──────────────> /journal/new
│   │           ├── Cancel ────────────────────────> /journal
│   │           ├── Simulated voice recording/review
│   │           ├── Asset tag ─────────────────────> /profile/plan#assets
│   │           ├── Routine phrase opens local modal
│   │           └── Save draft ────────────────────> /journal
│   │
│   ├── 3.2 Deprecated Dashboard Compatibility
│   │   ├── /dashboard
│   │   │   └── redirect ──────────────────────────> /profile
│   │   ├── /dashboard/assets
│   │   │   └── redirect ──────────────────────────> /profile/plan
│   │   ├── /dashboard/assets/new
│   │   │   └── redirect ──────────────────────────> /profile/plan
│   │   ├── /dashboard/routines
│   │   │   └── redirect ──────────────────────────> /profile/plan
│   │   └── /dashboard/routines/new
│   │       └── redirect ──────────────────────────> /profile/plan
│   │
│   └── 3.3 Profile
│       ├── /profile
│       │   ├── Account identity from Firebase Auth/demo fallback
│       │   ├── My Legacy Plan ────────────────────> /profile/plan
│       │   ├── Emergency contact status
│       │   ├── Check-in health and locked delivery status
│       │   ├── Disconnection thresholds summary
│       │   ├── Recipient unlock phrase ───────────> /profile/secret
│       │   ├── Account settings ──────────────────> /profile/settings
│       │   └── API usage ─────────────────────────> /profile/settings/usage
│       ├── /profile/plan
│       │   ├── Back ──────────────────────────────> /profile
│       │   ├── Done ──────────────────────────────> /profile
│       │   └── Cards for people, assets, documents, accounts, bills, routines, wishes
│       ├── /profile/summary
│       │   └── redirect ──────────────────────────> /profile/plan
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
| `/login` | Public & Auth | Branding, Google sign-in, email CTA to `/login/email`. |
| `/login/email` | Public & Auth | Firebase email/password sign-in and sign-up form. |
| `/auth/verify` | Public & Auth | Account verification placeholder; no private legacy unlock; links to `/profile/plan`. |
| `/onboarding/live` | Onboarding | Live conversation prototype with transcript, extraction chips, waveform, and next step to review. |
| `/onboarding/review` | Onboarding | Editable important-people review. |
| `/onboarding/legacy` | Onboarding | Legacy/document collection conversation. |
| `/onboarding/property` | Onboarding | Editable property details form. |
| `/onboarding/summary` | Onboarding | Compatibility view for the shared My Legacy Plan summary; save finishes onboarding. |
| `/onboarding/success` | Onboarding | Completion screen linking to `/home`. |
| `/home` | Main App | Daily mood check-in; save action updates local saved mood message. |
| `/journal` | Main App | Date-sorted journal list with create-entry FAB. |
| `/journal/new` | Main App | Voice journal recording/review with inline asset and routine entities. |
| `/dashboard` | Compatibility | Redirects to `/profile`. |
| `/dashboard/assets` | Compatibility | Redirects to `/profile/plan`. |
| `/dashboard/assets/new` | Compatibility | Redirects to `/profile/plan`. |
| `/dashboard/routines` | Compatibility | Redirects to `/profile/plan`. |
| `/dashboard/routines/new` | Compatibility | Redirects to `/profile/plan`. |
| `/profile` | Main App | Account identity, My Legacy Plan CTA, safety status, thresholds, and account links. |
| `/profile/plan` | Main App | Canonical My Legacy Plan center for people, assets, documents, accounts, subscriptions, routines, and wishes. |
| `/profile/summary` | Compatibility | Redirects to `/profile/plan`. |
| `/profile/secret` | Main App | Recipient unlock phrase screen. |
| `/profile/settings` | Main App | Language, reminders, billing/API quota link, sign out. |
| `/profile/settings/usage` | Main App | LLM API token usage, budget breakdown, and recent AI calls. |
| `/verify-death` | Verification | Public simulated contact verification; delivery remains locked. |
| `/legacy-portal` | Recipient | Public scoped demo preview; no passwords or private secrets. |

## API Index

No backend implementation is currently present in this checkout, and the current
frontend does not call backend endpoints.
