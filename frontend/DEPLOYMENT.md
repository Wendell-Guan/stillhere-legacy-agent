# Frontend Deployment

This document records the Phase 1 frontend deployment decision for StillHere.

The current app is a Next.js App Router UI prototype that uses client components,
static route rendering, local demo state, Playwright checks, and no backend calls.

## Recommended Phase 1 Path

Use Cloud Run for the frontend service during Phase 1.

Cloud Run keeps the deployment close to the planned backend runtime, supports a
standard Node server for Next.js, and avoids accidental route gaps while the app
still contains App Router pages and future server integration points.

Firebase Hosting can sit in front of Cloud Run later as the CDN and routing layer.

## Local Commands

Run all commands from `frontend/`.

```bash
npm install
npm run lint
npm run build
npm run test:e2e
npm run dev -- --hostname 127.0.0.1 --port 3000
```

The Playwright config starts its own local dev server on port 3000 when one is
not already running.

If Playwright appears to use stale UI, stop any old local Next.js process on
port 3000 and rerun the test command.

## Cloud Run Service

Cloud Run is the preferred Phase 1 deployment target.

Use a Node runtime or Docker image that runs `next build` during image creation
and starts the Next.js production server at runtime.

The service should listen on the port supplied by Cloud Run through `PORT`.

A minimal runtime command is:

```bash
npm run build
npm run start -- --hostname 0.0.0.0 --port "$PORT"
```

For Docker, keep the build context at `frontend/` unless a monorepo build system
is introduced.

Include `package.json` and `package-lock.json` in the image and install with
`npm ci`.

Do not copy local Playwright reports, `test-results/`, `.next/cache`, or any
developer secrets into the image.

## Firebase Hosting Rewrite Option

Firebase Hosting is a good public entry point when the team wants CDN behavior,
custom domains, and simple route forwarding.

Use Firebase Hosting rewrites to send all dynamic Next.js routes to the Cloud Run
frontend service.

Important Phase 1 routes that must be preserved by hosting rewrites:

- `/login`
- `/auth/verify`
- `/home`
- `/dashboard`
- `/dashboard/assets`
- `/dashboard/routines`
- `/profile`
- `/profile/secret`
- `/verify-death`
- `/legacy-portal`

Avoid a partial rewrite that only serves `/` and `/login`; emergency-contact and
recipient routes are first-class product surfaces.

## Static Export

Static export may become acceptable if the frontend stays fully static and does
not rely on Next.js server features, middleware, authenticated server rendering,
or dynamic API-backed route behavior.

Phase 1 should not optimize around static export because later phases will add
auth, encrypted setup state, and backend API integration.

If static export is revisited, verify every public route with Playwright after
the export and confirm direct browser refresh works for nested routes.

## Environment Variables

Phase 1 does not require runtime secrets.

Future Firebase, messaging, voice, or backend API values should use hosting
environment variables or Secret Manager-backed deployment configuration.

Never commit Firebase service account keys, provider API keys, or backend tokens
to the frontend repo.

## Build Root

`next.config.ts` sets `turbopack.root` to the current frontend working directory.

This avoids Next.js inferring a parent directory when another lockfile exists
above the repo.

Run `npm run build` after changing the repo layout, package manager, or workspace
root.

## Verification Gate

Before deploying a Phase 1 build, run:

```bash
npm run lint
npm run build
npm run test:e2e
```

The E2E suite covers desktop and mobile Chrome.

Deployment is not ready if public verification or recipient unlock routes show
the owner bottom navigation.

Deployment is not ready if any route implies private content can be released
from a missed check-in alone.

Deployment is not ready if the copy describes StillHere as a legal will
replacement.

## Current Decision

Deploy the frontend as a Next.js Node service on Cloud Run for Phase 1 demos.

Add Firebase Hosting as a CDN/rewrite layer when the project needs custom-domain
routing or Firebase-native launch flow.

Keep static export as a later optimization only after auth and backend route
needs are understood.
