## Context

Booking is maker-checker: loan ops prepares, a second user confirms (books in simulated core banking and disburses).
Today the checker is any other `LOAN_OPS` user (build plan 7.5). PRD 4.1 names a loan operations supervisor as the
checker. There is one confirm endpoint, `POST /applications/:id/booking/confirm`; the booking exceptions queue retry and
the F5 home loan booking both call it, so one rule covers every confirm path.

## Goals / Non-Goals

**Goals:** only a supervisor confirms or retries; maker-checker unchanged; idempotent replays unchanged; refusals are
audited; seed demo still runs Marco prepares, Ella confirms.

**Non-Goals:** a role hierarchy engine; more than one supervisor in the seed; logging maker-checker refusals.

## Decisions

### D1. New role `LOAN_OPS_SUPERVISOR` (John's choice)
Alternative considered: a boolean `is_supervisor` on `users`, kept inside `LOAN_OPS` (like approvers carry
`authority_limit_centavos`). That needs a migration but touches fewer places. John chose the role: it matches the PRD
wording, the permission is visible in `@Roles` and in the user's role label, and a user holds exactly one role, so
"supervisor" is a separate job, not a hidden attribute. Cost: every list that names `LOAN_OPS` must also name the
supervisor (about 12 places in API, UI and back office).

### D2. One shared list `LOAN_OPS_ROLES` to stop drift
`packages/shared/src/roles.ts` exports `LOAN_OPS_ROLES = ['LOAN_OPS', 'LOAN_OPS_SUPERVISOR']`, `BOOKING_CHECKER_ROLE`
and `isLoanOps(role)`. The API (`@Roles(...LOAN_OPS_ROLES)` on prepare, confirm and collateral; `canView`; the
applications list) uses them directly. The back office may only import `@whitebank/ui` (ADR-002 R2, ADR-004 R1,
`boundaries.mjs`), so `packages/ui/src/roles.ts` re-exports them next to `REPORT_ROLES`. `Record<Role, ...>` maps
(labels, landing, nav) fail type-check if the new role is missing.

### D3. Confirm route admits both loan ops roles; the service decides
If `@Roles('LOAN_OPS_SUPERVISOR')` guarded the route, Marco would get a generic `FORBIDDEN_ROLE` with no case activity.
The route admits `LOAN_OPS_ROLES`; `BookingService.confirm` refuses a non-supervisor with `CHECKER_NOT_SUPERVISOR` and
logs `BOOKING_CONFIRM_REFUSED`. Other roles still stop at the guard.

### D4. Order of checks in confirm (John chose maker-checker first, 28 Nov 2026)
1. `Idempotency-Key` header present and 8-128 chars (`400`).
2. Lock the application row (`404` if missing).
3. Maker-checker: if a booking exists and the caller prepared it, `403 MAKER_CHECKER`.
4. Supervisor: if the caller is not `LOAN_OPS_SUPERVISOR`: `404` if loan ops cannot view the case (not approved, no
   row written); otherwise write `BOOKING_CONFIRM_REFUSED` and return a "refused" outcome so the transaction commits, then
   throw `403 CHECKER_NOT_SUPERVISOR` after it (same pattern as the existing "failed" outcome, which keeps its
   `BOOKING_FAILED` row).
5. Idempotency replay, `ALREADY_BOOKED`, state check, then book and disburse.

Both refusals come before replay, so a refused caller cannot read a stored booking response by reusing a key (today the
request hash is `booking.confirm:<id>` and not tied to a user). Ella's replays still work because she passes 3 and 4.
Build plan F1 item 5 ("Marco tries to confirm his own booking -> `403 MAKER_CHECKER`") is unchanged.

Alternative not taken: supervisor check first (authorization before reading any data). Simpler rule, but Marco on his own
booking would get `CHECKER_NOT_SUPERVISOR` and the F1 acceptance item would change. John chose to keep F1 as written.

### D5. No migration
`users.role` is a varchar with no check constraint, and the seed upserts users by email, so re-seeding moves Ella to the
new role. The DB check `checked_by <> prepared_by` stays.

### D6. Back office
A pure helper `confirmBlock(user, booking)` in `apps/backoffice/lib/booking.ts` returns why this user cannot confirm
(`maker`, `not-supervisor` or none), in the same order as the API, with the plain sentence to show. `ConfirmBooking`
uses it: the maker keeps today's maker-checker banner and "Try to confirm anyway" button (to show the server refusal on
camera); a non-supervisor who did not prepare sees a disabled button and "Only a loan operations supervisor can confirm
a booking". The replay demo card shows for supervisors only. The helper has a vitest unit test, so the UI Scenario has
an automated check besides the walk in the app. The history label for `BOOKING_CONFIRM_REFUSED` is plain words.

## Risks / Trade-offs

- [One supervisor in the seed: a booking Ella prepares can never be confirmed] -> demo script keeps Marco as maker;
  listed as a limitation in design notes. A second supervisor is a seed-only change later.
- [A missed `LOAN_OPS` list silently locks Ella out of a screen] -> D2 shared list, type-checked maps, e2e test that Ella
  can prepare and see an approved case, walk of the back office as Ella.
- [A non-supervisor on a case loan ops cannot see would leave an audit row on a case they have no access to] -> D4 step 4
  returns `404` with no row, matching `canView`.
- [Turnaround report credits booking stages to team `LOAN_OPS_SUPERVISOR`] -> intended (team = role); label comes from
  `ROLE_LABEL`.

## Migration Plan

Deploy and restart the API: it upserts the seed users on every boot, so Ella's role is updated. Rollback: revert the
commit and restart (the seed moves Ella back to `LOAN_OPS`).
