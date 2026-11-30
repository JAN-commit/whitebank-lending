PRD 4.1 roles and the F1/F2 booking step (build plan section 1, assumption 5).

## Why

PRD 4.1 lists one "Loan operations" role; the supervisor is a capacity inside that row, not a role. The app has a
separate `LOAN_OPS_SUPERVISOR` role (28 Nov 2026), so its roles no longer match the PRD table. Andrei decided on 30 Nov
2026 that the roles are the PRD 4.1 rows in scope (Branch officer, Loan officer, Approver, Loan operations) and that any
loan operations user may be maker or checker, never both on one booking.

## What Changes

- **BREAKING** Remove `LOAN_OPS_SUPERVISOR`. Ella Reyes and Lorna Pineda become `LOAN_OPS`, like Marco Bautista.
- Any `LOAN_OPS` user may prepare, confirm or retry a booking. Confirming or retrying your own booking stays
  `403 MAKER_CHECKER`; the database check stays.
- `403 CHECKER_NOT_SUPERVISOR` and its `BOOKING_CONFIRM_REFUSED` row go away. Loan ops on a case it cannot view still
  gets `404` with nothing written.
- Back office: one loan ops queue and Home; the maker note says another loan operations user must confirm; old history
  rows with the removed role read "Loan operations".
- Docs: build plan, README, design notes (with the full PRD 4.1 role table and a status per role), AI evidence log.

Modules: `packages/shared/src/` (role type, loan ops list), `packages/core/src/` (remove the error),
`packages/base/src/booking/` (checker rule), `packages/fixtures/src/` (seed roles), `packages/ui/src/` (permission
decision, labels, sign-in groups), `apps/backoffice/lib/`, `components/case/` and `app/` (nav, queues, Home, demo accounts,
history, booking and disbursement screen text), `apps/api/test/`, `docs/`, `README.md`.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `loan-booking`: checker is any other loan ops user; the supervisor rule, refusal code and row are removed.
- `permission-aware-actions`: maker note and loan ops scenarios drop the supervisor.
- `staff-sign-in`: loan ops Home scenario drops the supervisor.
- `staff-home`: loan ops Home also counts bookings to check; primary action is Booking.
- `staff-screen-feedback`: booking scenarios name a loan ops user.
- `case-list-search`: Booking paging scenario names Ella as loan ops.
- `assisted-application-stepper`: catalog refusal lists Ella as loan ops.
- `case-detail-layout`: the header note no longer lists a supervisor rule.

## Impact

No migration: `users.role` is free text and the API re-upserts seed users on start. Out of scope: Collections, Credit
risk manager, Compliance/audit, Tenant administrator and Platform operator stay deferred (docs only); branch scoping;
approver-made counter-offers; auditing maker-checker refusals; the open simulator endpoint.
