# Design

## Context

See proposal.md - Why. Every back office screen is a client component under `apps/backoffice/app/layout.tsx`, which wraps them in `SessionProvider`. Screens call the API through `api()` in `packages/ui/src/api.ts`, which turns a failed `fetch` into `ApiError(0, 'NETWORK')`; `describeError` maps that to "Cannot reach the server", and `ErrorState` shows it with a "Try again" button. The API already has a public `GET /api/health` that runs `SELECT 1` and returns 200, or 500 when the database is down. There is no browser test runner; `packages/ui` tests pure helpers with Vitest (for example `sign-in.ts`), and loading states are checked by walking them in the app (design-notes known limitations).

## Goals / Non-Goals

**Goals:** one gate for the whole back office, pure decision logic that is unit tested, and no change to the screens or the API.

**Non-Goals:** re-checking the API while the app is in use, or a progress bar with a countdown.

## Decisions

**D1. One client gate in the layout, around the screens.** `ServerGate` (`packages/ui/src/server-gate.tsx`, exported as `@whitebank/ui/server-gate`) wraps `{children}` inside `SessionProvider` in the back office layout. The screens mount only once the API answers, so their own first fetch never hits a sleeping API. Once the API has answered, the gate stays open for the rest of the page's life; client-side navigation does not re-check. Alternative (Andrei): auto-retry on each screen's `ErrorState`. Not taken: it touches every list screen and does not cover sign-in.

**D1a. The root address skips the gate.** The back office root shows the static landing page to a signed-out visitor (spec public-landing), and that page calls no API, so the gate lets it through at once. The gate reads the current path: on `/` it renders the children with no check; on any other path, until the API has answered, it runs the wait. The landing's Sign in link is a plain link, so it is a full page load of `/login`, which waits. A signed-in user at `/` is sent to `/home` by a client-side redirect; the gate sees the path change and waits then. Alternative: gate the root too (one rule everywhere). Not taken (Andrei, after the proposal verifier flagged it): a page that needs no API would be blocked by the API, and spec public-landing would have to change. Trade-off: on a sleeping API the wait moves to the first click on Sign in. The decision is a pure `needsGate(pathname)` (true for every path but `/`).

**D2. A plain `fetch`, not `api()`.** The check calls `${API_URL}/health` with no headers, so it never sends the stored session token and a 401 can never trigger the sign-in redirect in `api()`. Only a 2xx counts as up; a network error, a timeout or any other status (for example the 500 when the database is down) counts as not yet. That rule is a pure `isUp(status)` so a test covers the 500. The request is built by a pure `healthRequest()` so a test can check it carries no headers, hence no `Authorization`.

**D3. Pure timing rule.** `server-wait.ts` holds `CHECK_EVERY_MS = 3000`, `ATTEMPT_TIMEOUT_MS = 8000`, `GIVE_UP_AFTER_MS = 90000`, `QUIET_FOR_MS = 600` and `nextStep(ok, elapsedMs)` returning `ready`, `retry` or `give-up`. `ok` wins over time, so an answer that arrives just after 90 s still opens the app. Each attempt is aborted after 8 s, because a sleeping Render service can hold a request open while it wakes. 90 s is Andrei's choice: Render takes about a minute to wake. Alternative (Andrei): wait with no limit. Not taken: a real outage would look like loading forever.

**D4. No flash when the API is up.** For the first 600 ms the gate renders an empty page with the normal background, not the message, so a fast answer shows the screen with no "Please wait" flicker. After that it shows "Please wait, connecting to the server..." in a `role="status"` polite live region.

**D5. Giving up reuses `ErrorState`.** At 90 s the gate renders `ErrorState` with `ApiError(0, 'NETWORK', ...)`, so the title is the same "Cannot reach the server" and the same "Try again" button as on the screens, with no raw code. Try again starts a fresh 90 s wait from the waiting screen.

## Risks / Trade-offs

- [An API that stops mid-use is not caught by the gate] -> The screens' existing error with retry covers it; the "API unreachable" (staff-screen-feedback) and "Cases cannot load" (staff-home) Scenarios are reworded to that case.
- [Gated screens no longer render on the server] -> All back office screens are client components that read the session after mount, so nothing visible is lost; the gate renders the empty background on the server. The root is not gated (D1a), so the landing still renders as before.
- [The wait screens cannot be unit tested without a browser test runner] -> Timing and request rules are unit tested; the screens are walked with the API stopped, started late and with the database stopped, and the walk is recorded in the evidence log.
- [Each full page load adds one health request] -> One small public request; it counts toward the per-address rate limit (300 per 60 s), which a person reloading cannot reach.
