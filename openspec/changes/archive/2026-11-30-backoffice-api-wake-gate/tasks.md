# Tasks

Test levels (D8 of `revamp-ui`, kept): pure functions get a Vitest unit test. Behavior that only exists in the rendered page is walked in the back office and recorded in `docs/ai-evidence-log.md`. Walks run locally: API on :3001, back office on :3000, Postgres from `pnpm db:up`.

## 1. Contracts

- [x] 1.1 `packages/ui/src/server-wait.ts`: the constants `CHECK_EVERY_MS` (3000), `ATTEMPT_TIMEOUT_MS` (8000), `GIVE_UP_AFTER_MS` (90000), `QUIET_FOR_MS` (600), the `GateStep` type (`ready` | `retry` | `give-up`) and the signatures of `nextStep(ok, elapsedMs)`, `isUp(status)`, `needsGate(pathname)` and `healthRequest()` (D1a, D2, D3). Verify: `pnpm --filter @whitebank/ui exec tsc --noEmit` passes.

## 2. Implementation

- [x] 2.1 `server-wait.ts`: `nextStep` returns `ready` when `ok` (whatever the time), `give-up` when not ok and `elapsedMs >= GIVE_UP_AFTER_MS`, else `retry`. `isUp(status)` is true only for 200 to 299. `needsGate(pathname)` is false only for `/`. `healthRequest()` returns `${API_URL}/health` with `method: 'GET'` and no headers (D1a, D2, D3). Verify: unit tests in 3.1.
- [x] 2.2 `packages/ui/src/server-gate.tsx` (`'use client'`): `ServerGate` reads the current path; when `needsGate` is false it renders the children with no check. Otherwise, until the API has answered once, it runs the check loop (each attempt aborted after `ATTEMPT_TIMEOUT_MS`, `isUp` on the status, a network error or timeout is not up, `CHECK_EVERY_MS` between attempts), renders an empty page for the first `QUIET_FOR_MS`, then "Please wait, connecting to the server..." in a `role="status"` polite live region, the children on `ready`, and `ErrorState` with `ApiError(0, 'NETWORK', ...)` and a "Try again" that restarts the wait on `give-up`. Once ready it stays ready for the page's life, so a client-side move from `/` to `/home` starts the wait and later moves do not. Timers and the in-flight request are cleared on unmount (D1, D1a, D3, D4, D5). Add `"./server-gate": "./src/server-gate.tsx"` to `packages/ui/package.json` exports. Verify: walks 4.1 to 4.6.
- [x] 2.3 `apps/backoffice/app/layout.tsx`: `<SessionProvider><ServerGate>{children}</ServerGate></SessionProvider>`; `Toaster` and `ResultHost` stay outside the gate (D1). Verify: `pnpm --filter @whitebank/backoffice exec tsc --noEmit` passes and walk 4.2.

## 3. Unit tests

- [x] 3.1 `packages/ui/src/server-wait.spec.ts`, one test per rule a Scenario relies on: "API already up" (`nextStep(true, 0)` is `ready`), "API waking up" (`nextStep(false, 60000)` is `retry`, then `nextStep(true, 63000)` is `ready`), "API never answers" (`nextStep(false, 90000)` is `give-up`, `nextStep(false, 89999)` is `retry`), "API answers with an error" (`isUp(500)` and `isUp(503)` are false, `isUp(200)` and `isUp(204)` true, and `nextStep(false, 10000)` is `retry`), "Retry after giving up" (a restarted wait at elapsed 0 is `retry`, not `give-up`), "Landing page while the API sleeps" (`needsGate('/')` is false; `needsGate('/login')`, `needsGate('/home')` and `needsGate('/queues')` are true), and the no-token rule (`healthRequest()` has no headers at all and its URL ends in `/health`). Verify: `pnpm --filter @whitebank/ui test` passes.

## 4. Walk every Scenario

- [x] 4.1 Walk "API waking up": API stopped, open `/login`, start the API about 30 s later; the waiting message shows with no form, then the sign-in form appears with no reload.
- [x] 4.2 Walk "API already up": API running, signed in as Paolo Tan, reload Home; it shows with no "Please wait" message.
- [x] 4.3 Walk "API never answers": API stopped, open the back office, wait 90 s; "Cannot reach the server" with "Try again" shows and no `NETWORK` code.
- [x] 4.4 Walk "Retry after giving up": from 4.3, start the API and press "Try again"; the waiting message shows, then the screen.
- [x] 4.5 Walk "API answers with an error": API running with Postgres stopped (`docker stop` on the db container); the waiting message stays, no screen shows; start Postgres within 90 s and the screen appears.
- [x] 4.6 Walk "Signed-out user on a protected screen": signed out, API stopped, open `/queues`, start the API; the waiting message shows, then sign-in, with no case rows shown.
- [x] 4.6a Walk "Landing page while the API sleeps": signed out, API stopped, open `/`; the landing shows at once with no waiting message; press Sign in, the waiting message shows; start the API and the sign-in form appears. Then, signed in, open `/` with the API stopped: the waiting message shows after the redirect to Home.
- [x] 4.7 Walk "API unreachable" (staff-screen-feedback) and "Cases cannot load" (staff-home): open the back office with the API up, sign in, stop the API, then go to Work queues and Home by the sidebar; each shows "Cannot reach the server" with "Try again".

## 5. Docs

- [x] 5.1 `docs/design-notes.md` Known limitations, Render sentence: opening the back office while the API sleeps shows "Please wait" for up to 90 s, then "Cannot reach the server"; the landing at the root is not gated, so the wait starts at Sign in; an API that stops mid-use is not re-checked. Verify: the sentence matches D1, D1a and D3.
- [x] 5.2 `README.md` "Deploy on Render" smoke test: note that the first open after idle shows "Please wait" for about a minute. Verify: the step reads correctly.
- [x] 5.3 `docs/ai-evidence-log.md`: new entry with Andrei's choices (one gate, 90 s then error, landing not gated), the options not taken, the proposal verifier's REJECT on the landing and how it was resolved, the unit test result and the walk results 4.1 to 4.7.

## Workflow follow-up

- `/spec-review backoffice-api-wake-gate`, `/code-review`, `/wb-done`, `/opsx:archive backoffice-api-wake-gate`, PR.
