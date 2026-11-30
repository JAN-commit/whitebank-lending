# Tasks

## 1. Types and shared role lists

- [x] 1.1 `packages/shared/src/roles.ts`: remove `LOAN_OPS_SUPERVISOR` from `Role`, set `LOAN_OPS_ROLES = ['LOAN_OPS']`, delete `BOOKING_CHECKER_ROLE`; update `roles.spec.ts`
- [x] 1.2 `packages/ui/src/roles.ts`: stop re-exporting `BOOKING_CHECKER_ROLE`
- [x] 1.3 `packages/ui/src/format.ts`: drop the role from `ROLE_LABEL`; add `roleLabel(role: string)` (old supervisor value -> "Loan operations", unknown -> "Staff") (design D5)
- [x] 1.4 `packages/ui/src/login-screen.tsx` `DEMO_ROLE_ORDER` and `packages/core/src/domain-error.ts` `ROLE_NAME`: drop the role; delete `Errors.checkerNotSupervisor`
- [x] 1.5 `packages/ui/src/errors.ts`: drop the `CHECKER_NOT_SUPERVISOR` title

## 2. API

- [x] 2.1 `packages/base/src/booking/booking.service.ts`: `refuseChecker` = maker-checker (403) then `canView` (404); remove the `refused` outcome, the `BOOKING_CONFIRM_REFUSED` write and the supervisor wording in comments and the maker message ("Another loan operations user must confirm it") (design D3)
- [x] 2.2 `packages/base/src/applications/applications.controller.ts`: update the confirm comment (no supervisor rule)
- [x] 2.3 `packages/fixtures/src/seed-data.ts`: Ella Reyes and Lorna Pineda become `LOAN_OPS`, no maker or checker labels on any loan ops user (maker and checker are steps on one booking, not people); the Demo accounts dialog shows no note for them

## 3. Back office

- [x] 3.1 `packages/ui/src/can.ts`: remove the `supervisor` hide reason and note, `LOAN_OPS` list is one role, maker note "You prepared this booking. Another loan operations user must confirm."
- [x] 3.2 `apps/backoffice/lib/nav.ts`, `queues.ts` (queues, blurbs, `LANDING`), `home.ts`: one loan ops entry with the booking queue (ready, waiting for checker, failed, booked) (design D6)
- [x] 3.2a `apps/backoffice/app/booking/page.tsx` ("Supervisor confirms" tag -> "Another loan ops user confirms"), `app/cases/[id]/page.tsx` (pending-check banner), `app/disbursements/page.tsx` (empty hint): drop the supervisor wording
- [x] 3.3 `apps/backoffice/lib/demo-accounts.ts`: Ella and Lorna under Loan operations
- [x] 3.3b `apps/backoffice/lib/demo-accounts.ts`, `packages/ui/src/login-screen.tsx`: the Demo accounts dialog shows only names under each role, no notes (no maker, checker, second officer or limit labels; Andrei's request after seeing the dialog); `demo-accounts.test.ts` checks it
- [x] 3.4 `apps/backoffice/components/case/HistoryPanel.tsx`: use `roleLabel`; `activity-text.ts`: keep `BOOKING_CONFIRM_REFUSED` text for old rows, reason in the past tense
- [x] 3.5 Grep `apps/`, `packages/`, `docs/`, `README.md` and this change's spec deltas for any remaining "supervisor" text and fix it (except history kept on purpose: archived changes, the evidence log entries that describe the 28 Nov work); after archive, grep `openspec/specs/` too

## 4. Tests (each Scenario)

- [x] 4.1 e2e `booking.e2e-spec.ts`: replace the two `CHECKER_NOT_SUPERVISOR` tests with: Ella prepares, Marco confirms -> `DISBURSED`, one loan account and one disbursement, preparer Ella and checker Marco (Scenarios: Any other loan ops user confirms; Another loan ops user prepares)
- [x] 4.2 e2e `booking.e2e-spec.ts`: core timeout on Marco's booking, Marco retries -> 403 `MAKER_CHECKER`, still `BOOKING_FAILED`; Ella retries -> same booking key, one loan account (Scenarios: Maker retries own failed booking; Core timeout then retry; Disbursement failure after booking)
- [x] 4.3 e2e: Marco confirms own booking -> 403 `MAKER_CHECKER`; Ella confirms own -> 403 (Scenarios: Maker confirms own booking (F1); API still refuses the maker when called directly)
- [x] 4.4 e2e: Marco reuses Ella's key on his booking -> 403, no replay; same-key, missing-key and concurrent tests stay green (Scenarios: Maker reuses the key; Refusal before replay; Same key twice; Missing key; Two concurrent confirms)
- [x] 4.5 e2e: Marco confirms a not-yet-approved case -> 404 and zero activity rows; loan officer confirms -> 403 `FORBIDDEN_ROLE`; approver prepares -> 403 (Scenarios: Loan ops on a case it cannot view; Other role confirms; Wrong role prepares)
- [x] 4.6 e2e `flows.e2e-spec.ts` F1 and F2 stay green with Ella as checker (Scenarios: Prepare a ready case; Happy path (F1); Counter-offer terms are booked (F2); Full history)
- [x] 4.7 e2e `security.e2e-spec.ts`: catalog refusal for Ella as loan ops still 403 with no demo hint (Scenarios: Other roles cannot read the demo hint; Demo hint stays out of cases)
- [x] 4.8 Unit `packages/ui/src/format.spec.ts` (or nearest): `roleLabel` of the old supervisor value is "Loan operations" and of an unknown value is "Staff" (Scenario: History written under the old supervisor role)
- [x] 4.9 Unit `can.spec.ts`: Marco on Ella's pending booking sees confirm; Ella on her own sees the new maker note; loan officer and recommender cases stay green (Scenarios: Loan operations user on a booking another user prepared; Loan operations user prepared the booking; Loan officer on a recommended case; Recommender holds the approver role)
- [x] 4.10 Unit `nav.test.ts`, `queues.test.ts`, `home.test.ts`: remove supervisor cases; loan ops lands on Home with the booking queue and Booking as primary action (Scenarios: Loan operations user signs in; Approver signs in; Loan officer Home action; Approver Home action; Loan operations Home action; Navigation for an approver; Simulated services link for every role)
- [x] 4.11 Unit `errors.spec.ts`: remove the `CHECKER_NOT_SUPERVISOR` banner test; `action-text.spec.ts` stays green (Scenarios: Booking succeeds; Booking fails while core banking is down; Disbursement shows the result; Replayed booking says nothing new was created; Approve shows the result)
- [x] 4.12 Manual only (no automated test exists for these today; say so in the change summary). Walked 30 Nov 2026 by the AI with a Playwright script in the real back office on an isolated stack (E16). Walk in the app as Marco then Ella: core outage confirm shows no result modal; Booking paging moves only "Ready to book"; approvals page 2 shows only recommended cases (Scenarios: Failure has no result modal; Two lists page on their own; Paging never widens what a role sees)
- [x] 4.12a `packages/ui/src/can.spec.ts`: `noteFor` on Marco and Ella's booking returns no note, and `HideReason` no longer has a supervisor value (type-checked), so the case header note list has no supervisor reason; the layout itself has no automated test and was walked in the browser on 30 Nov 2026 (Rina on the History tab keeps Review and decide in the header; Miguel on Liza's case waiting for the checker sees no action buttons and full-width tabs; E16) (Scenarios: Approver on the History tab; No action for this user)
- [x] 4.13 `pnpm turbo test --force` (with `pnpm db:up`) all green

## 5. Docs

- [x] 5.1 `docs/build-plan.md`: status line, section 1 roles table (four roles) and the "These five roles" sentence, section 2 lifecycle diagram ("loan ops, not the maker, confirms"), assumption 5 reworded as Andrei's PRD 4.1 reading (30 Nov 2026), section 6 AC (no `CHECKER_NOT_SUPERVISOR`), the "Scope narrowed" roles row
- [x] 5.2 `docs/design-notes.md`: roles table, F2 journey diagram (Ella as loan ops checker), AC7, security boundaries rows; add the PRD 4.1 role table (built roles with their users; the deferred roles and the phase 2 platform operator in one row) and the limitation "any second loan ops user can confirm"; re-render `design-notes.pdf`
- [x] 5.3 `README.md`: roles and demo users table
- [x] 5.4 `docs/ai-evidence-log.md`: new `E<n>` entry (what the AI did, what Andrei decided, what was verified); `docs/ai-evidence-summary.md`: the booking row says the supervisor checker was later replaced by any other loan ops user (keep it under 500 words)
- [x] 5.5 `CHANGELOG.md` `[Unreleased]` line

## Workflow follow-up

- `/spec-review merge-loan-ops-roles`, walk the Scenarios, `/code-review`, `/wb-done`, `/opsx:archive`, PR (Andrei creates the branch and merges).
