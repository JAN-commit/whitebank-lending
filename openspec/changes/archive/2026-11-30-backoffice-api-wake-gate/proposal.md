# Proposal

Dev deployment (docs/build-plan.md section 9 item 10) and staff screens (spec staff-screen-feedback): the back office waits for a sleeping API instead of failing on open.

## Why

On the fallback host (Render free plan) the API sleeps after 15 idle minutes and takes about a minute to wake. Opening the back office then shows "Cannot reach the server", which looks broken on Demo Day.

## What Changes

- Every back office screen except the root, including sign-in, first checks the API's public health check. Until it answers, the app shows only "Please wait, connecting to the server..." and checks again every few seconds, then shows the requested screen.
- The root keeps showing the static landing page to signed-out visitors at once (spec public-landing unchanged); its Sign in link is where the wait starts. Option not taken (Andrei): gating the root too.
- After about 90 seconds with no answer, it shows "Cannot reach the server" with a retry button that starts the wait again.
- A fast answer shows no waiting message.
- The per-screen "Cannot reach the server" with retry stays for an API that stops after opening; "API unreachable" and "Cases cannot load" are reworded to that case.

Options not taken (Andrei): auto-retry on each screen (touches every list screen, misses sign-in); waiting with no limit (a real outage looks like loading forever).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `staff-screen-feedback`: new requirement "Wait for the server when the back office opens"; the "API unreachable" Scenario now covers an API that stops after opening.
- `staff-home`: the "Cases cannot load" Scenario now covers an API that stops after opening.

## Impact

- `packages/ui/src/` (shared React components): a server-wait gate component and a pure timing helper with unit tests; a new export in `packages/ui/package.json`.
- `apps/backoffice/app/layout.tsx` (back office wiring): wraps the screens in the gate.
- No API change: the check uses the existing public `GET /api/health`, sends no token and gets no personal data.
- Docs: `docs/design-notes.md`, `README.md` (Render smoke test), `docs/ai-evidence-log.md`.

## Out of scope

- The landing page, on the customer site (`apps/web`) and at the back office root: static, calls no API, not gated.
- Keeping the API awake (keep-alive ping or a paid plan).
- Re-checking the API mid-use; the per-screen error covers it.
- Any change to the API, auth, roles or money rules.
