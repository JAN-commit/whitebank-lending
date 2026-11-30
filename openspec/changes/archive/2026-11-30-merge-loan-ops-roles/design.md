# Design

## Context

See proposal.md - Why. Today the checker rule is two steps in `BookingService.refuseChecker`: maker-checker (403
`MAKER_CHECKER`), then "role must be `BOOKING_CHECKER_ROLE`" (otherwise a `BOOKING_CONFIRM_REFUSED` row is committed and
403 `CHECKER_NOT_SUPERVISOR` is thrown, or 404 when loan ops cannot view the case). The role list lives once in
`packages/shared/src/roles.ts` (`Role`, `LOAN_OPS_ROLES`, `BOOKING_CHECKER_ROLE`, `isLoanOps`) and is used by the API
guard, case visibility, `can()` in `packages/ui`, and the back office nav, queues and Home. `users.role` is a plain
varchar (no enum or check constraint), and `seed()` upserts `SEED_USERS` by email on every API start.

## Goals / Non-Goals

**Goals:**
- One loan operations role; the only booking rule left is "checker is not the preparer" (API and DB).
- Keep the 404 for a loan ops user on a case it cannot view, now for every loan ops user.
- Old history rows (Render demo data) never show a raw role code or an undefined label.

**Non-Goals:**
- No new role flag, no supervisor capacity, no change to approval, authority limits or the open simulator endpoint.
- No rewrite of existing `case_activities` rows (the audit trail stays as written).

## Decisions

1. **Remove the role outright, no `is_supervisor` flag.** Andrei chose "loan ops lang": any loan ops user may be maker or
   checker, never both on one booking. Alternative considered: one `LOAN_OPS` role plus a supervisor flag on the user
   (matches the PRD sentence "a loan operations supervisor approves each booking as checker" more literally). Not taken:
   it keeps the second rule and a migration for no demo value; Mechanics 1c only asks that the preparer cannot approve.
   The PRD reading is recorded as an assumption in build plan section 7.
2. **Keep `LOAN_OPS_ROLES` and `isLoanOps`, drop `BOOKING_CHECKER_ROLE`.** `LOAN_OPS_ROLES` becomes `['LOAN_OPS']` so call
   sites (`@Roles(...LOAN_OPS_ROLES)`, `canView`) stay unchanged and small. Alternative: replace every use with the literal
   `'LOAN_OPS'`; more churn, same behavior.
3. **`refuseChecker` becomes: maker-checker, then `canView` (404).** It no longer writes a row or returns `refused`, so the
   `refused` outcome branch and `Errors.checkerNotSupervisor` are deleted. Order in the spec becomes header, lock,
   maker-checker, visibility, replay, already booked, state. A maker refusal still writes no row (unchanged behavior).
   Alternative considered: log maker refusals as `BOOKING_CONFIRM_REFUSED`; out of scope (new behavior).
4. **No migration.** The seed upsert changes Ella and Lorna to `LOAN_OPS` on the next start (local `pnpm db:reset` or the
   Render deploy). A user row still holding the old value before that start would fail every `@Roles` check, which is
   safe (deny), and lasts only until the seed runs at boot.
5. **Legacy labels in the back office.** A `roleLabel(role: string)` helper in `packages/ui/src/format.ts` returns
   `ROLE_LABEL[role]`, maps the old supervisor value to "Loan operations", and falls back to "Staff" for anything
   unknown. `HistoryPanel` uses it. `activity-text.ts` keeps the `BOOKING_CONFIRM_REFUSED` text for old rows but words
   the reason as past ("refused under the earlier supervisor rule"). `errors.ts` drops `CHECKER_NOT_SUPERVISOR`.
6. **Queues and Home.** Loan ops gets what the supervisor had: ready to book, waiting for checker, failed and booked.
   The maker sees their own pending booking with the maker note instead of the confirm button.

## Risks / Trade-offs

- [The PRD sentence names a supervisor as checker] → Recorded as Andrei's assumption with the reason; design notes and
  the role table say the supervisor capacity is not modelled.
- [Weaker control: any second loan ops user can release money] → Maker-checker still holds in API and DB; noted as a
  limitation and a next step (supervisor flag or approval matrix).
- [Render DB has history rows with the old role] → Decision 5 keeps them readable; no data rewrite.
- [Night-before-deadline change touches booking] → Booking e2e (idempotency, concurrency, retry) must stay green; run
  `pnpm turbo test --force` before the PR.

## Migration Plan

Deploy as usual: the API boot runs migrations (none new) and the seed upsert. Locally run `pnpm db:reset` or restart the
API. Rollback: revert the PR; the seed then sets Ella and Lorna back to the supervisor role on the next boot.
