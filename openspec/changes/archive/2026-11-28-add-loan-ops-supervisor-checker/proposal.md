## Why

PRD 4.1 says "a loan operations supervisor approves each booking as checker". Today any second `LOAN_OPS` user can confirm
(build plan 7.5, listed as a known difference from the PRD). John reversed that decision in chat on 28 Nov 2026 so the
build matches the PRD.

## What Changes

- New staff role `LOAN_OPS_SUPERVISOR`: can do everything `LOAN_OPS` can (prepare, collateral, closing queues, case
  visibility) and is the only role that can confirm a booking or retry a failed one.
- `POST /applications/:id/booking/confirm` by a plain `LOAN_OPS` user returns `403 CHECKER_NOT_SUPERVISOR` (RFC 9457
  problem details) and writes a `BOOKING_CONFIRM_REFUSED` case activity row. Nothing is booked.
- Maker-checker stays: a supervisor who prepared the booking still gets `403 MAKER_CHECKER`; the DB check
  `checked_by <> prepared_by` stays.
- Idempotent replays of a succeeded confirm by the supervisor keep working.
- One shared list `LOAN_OPS_ROLES` in `@whitebank/shared` so the API and the back office cannot drift.
- Seed: Ella Reyes becomes `LOAN_OPS_SUPERVISOR`; Marco Bautista stays `LOAN_OPS`. Demo: Marco prepares, Ella confirms.
- Back office: non-supervisors see Confirm and Retry disabled with "Only a loan operations supervisor can confirm a
  booking". The API stays the real check.
- Docs: build plan (status line, section 1, assumption 5, section 6), README, design notes section 5, AI evidence log.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `loan-booking`: confirm and retry are limited to `LOAN_OPS_SUPERVISOR` (maker-checker checked first); idempotent replay only for an authorized checker; prepare is open to both loan ops roles; new
  refusal activity.
- `reporting`: the loan ops supervisor, like loan ops, has no Reports access.

## Impact

- API: `applications.controller.ts`, `booking.service.ts`, `collateral.controller.ts`, `case.service.ts`,
  `applications.service.ts`, `domain-error.ts` (role name).
- Shared and UI: `packages/shared/src/roles.ts`, `packages/ui/src/{types,format,login-screen,roles}.ts(x)` (the back office reaches shared only through ui).
- Back office: `ActionPanel.tsx`, `SecuredPanels.tsx`, `cases/[id]/page.tsx`, `lib/nav.ts`, `lib/queues.ts`, history labels.
- Seed: `packages/fixtures/src/seed-data.ts`. No migration: `users.role` is a varchar with no check constraint, and the seed
  upserts users by email.
- Tests: e2e booking, security, flows, f5; `nav.test.ts`.

## Out of scope

- A user flag such as `is_supervisor` (considered and not chosen; see design).
- A second seeded supervisor. With one supervisor, a booking Ella prepares herself cannot be confirmed (listed as a
  limitation).
- Logging maker-checker refusals as activity (unchanged from today).
- Branch scoping or other PRD 4.1 differences.
