F1 and F2 intake (docs/build-plan.md section 9 item 3, LND-INT-006, LND-INT-007): spec the application API that staff use to create, edit and submit a personal loan application.

## Why

Every other step of the lifecycle has a capability spec (credit-decision, referral-approval, loan-booking), but the first step does not. The API rules for creating, editing and submitting an application (roles, product limits, completeness, consents, one open application per customer, case history) live only in `docs/build-plan.md`, in code and in e2e tests. `assisted-application-stepper` describes the screen and mentions the API only where the screen shows its refusals. Andrei asked on 29 Nov 2026 for the backend rules to have their own spec, so the flow is specced from application to disbursement.

## What Changes

- New capability `loan-application`: the API behavior that exists today, written as Requirements with GIVEN/WHEN/THEN Scenarios. No behavior changes.
- Scenarios already proven by e2e tests are linked to those tests. Scenarios with no test yet get one.

Modules:
- `openspec/specs/loan-application/spec.md` via the spec delta (on archive).
- `apps/api/test/loan-application.e2e-spec.ts` (new): a test for every Scenario that no existing test fully proves (see tasks.md section 3).
- `docs/ai-evidence-log.md`: one entry.

## Capabilities

### New Capabilities
- `loan-application`: create, edit and submit an application through the API; roles, product limits, completeness, consents, duplicates and case history.

### Modified Capabilities

(none)

## Out of scope

- Any change to API code, DTOs, roles, error codes, migrations or seed data. If writing a test shows the code disagrees with this spec, work stops and Andrei decides which one changes.
- The new application screen (`assisted-application-stepper` stays as it is).
- The decision itself after submit (`credit-decision`), case lists and search (`case-list-search`), case visibility by role.
- Demo customer refs: tests use the refs seeded today; `align-seed-with-test-cases` updates them when it lands.

## Impact

Docs and tests only. Lands with the other open changes on `feat/revamp-ui` (Andrei's choice, 29 Nov 2026).
