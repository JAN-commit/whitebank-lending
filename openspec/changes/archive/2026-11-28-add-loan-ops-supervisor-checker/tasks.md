## 1. Types and shared role lists

- [x] 1.1 Add `LOAN_OPS_SUPERVISOR` to `Role` in `packages/shared/src/roles.ts`; export `LOAN_OPS_ROLES`, `BOOKING_CHECKER_ROLE` and `isLoanOps(role)`, with a unit test in `roles.spec.ts`
- [x] 1.2 Re-export `LOAN_OPS_ROLES`, `BOOKING_CHECKER_ROLE` and `isLoanOps` from `packages/ui/src/roles.ts` (the back office reaches shared only through ui, ADR-002 R2 / ADR-004 R1)
- [x] 1.3 Add the role to `packages/ui/src/types.ts`, `ROLE_LABEL` (format.ts), `ROLE_ORDER` and login text (login-screen.tsx), `ROLE_NAME` (core domain-error.ts)
- [x] 1.4 Add `Errors.checkerNotSupervisor` (403 `CHECKER_NOT_SUPERVISOR`) in `packages/core/src/domain-error.ts`

## 2. API

- [x] 2.1 `applications.controller.ts`: prepare and confirm use `@Roles(...LOAN_OPS_ROLES)`
- [x] 2.2 `collateral.controller.ts`: the three loan ops routes use `@Roles(...LOAN_OPS_ROLES)`
- [x] 2.3 `case.service.ts` `canView` and `applications.service.ts` list filter use `isLoanOps`
- [x] 2.4 `booking.service.ts` confirm in the D4 order: header, lock, maker-checker, supervisor (404 if not viewable; else `BOOKING_CONFIRM_REFUSED` committed via a "refused" outcome, then 403), replay, `ALREADY_BOOKED`, state
- [x] 2.5 Seed: Ella Reyes `LOAN_OPS_SUPERVISOR`, Marco Bautista `LOAN_OPS` (`packages/fixtures/src/seed-data.ts`)

## 3. Back office

- [x] 3.1 `lib/nav.ts`, `lib/queues.ts` (queues, blurbs, LANDING): supervisor gets the loan ops sidebar, queues and landing
- [x] 3.2 `cases/[id]/page.tsx`, `SecuredPanels.tsx`: loan ops checks use `isLoanOps` from `@whitebank/ui/roles`
- [x] 3.3 `lib/booking.ts` `confirmBlock(user, booking)` helper (D6)
- [x] 3.4 `ActionPanel.tsx`: loan ops panel for both roles; `ConfirmBooking` uses `confirmBlock` (maker banner, or disabled button with "Only a loan operations supervisor can confirm a booking"); prepare text names the supervisor; replay demo card for supervisors only
- [x] 3.5 Plain history and audit label for `BOOKING_CONFIRM_REFUSED`

## 4. Tests (each Scenario)

- [x] 4.1 e2e booking: Ella prepares, Marco confirms -> 403 `CHECKER_NOT_SUPERVISOR` problem details, nothing booked, status unchanged, `BOOKING_CONFIRM_REFUSED` by Marco in history (Scenarios: Loan ops confirms a booking someone else prepared; Refusal is recorded; Supervisor prepares)
- [x] 4.2 e2e booking: core timeout on a booking Ella prepared, Marco retries -> 403, still `BOOKING_FAILED` (Scenario: Loan ops retries a failed booking); existing core-timeout and disbursement-failure retry tests now run with Ella as checker on Marco's booking -> same booking key, one loan account (Scenarios: Core timeout then retry; Disbursement failure after booking)
- [x] 4.3 e2e booking: Ella prepares then confirms -> 403 `MAKER_CHECKER` (Scenario: Supervisor confirms own booking)
- [x] 4.4 e2e booking: Marco reuses Ella's key on his booking -> 403 `MAKER_CHECKER`, no replay (Scenario: Non-supervisor reuses the key); existing same-key, missing-key and concurrent tests stay green (Scenarios: Same key twice; Missing key; Two concurrent confirms)
- [x] 4.5 e2e booking: Marco confirms a not-yet-approved case -> 404, no activity row (Scenario: Loan ops on a case it cannot view)
- [x] 4.6 e2e security: loan officer confirms -> 403 `FORBIDDEN_ROLE` (Scenario: Other role confirms); existing approver-prepares check `security.e2e-spec.ts` "a loan officer cannot approve and an approver cannot book" covers Scenario: Wrong role prepares; existing Marco maker-checker test stays `MAKER_CHECKER` (Scenario: Maker confirms own booking (F1))
- [x] 4.7 e2e reports: `LOAN_OPS_SUPERVISOR` gets 403 on `/reports/funnel` (Scenario: Loan ops supervisor is refused); existing `reports.e2e-spec.ts` tests stay green: "the six PRD roles can read every report" (Scenario: Allowed role reads a report), "branch officers and loan ops are refused" (Scenarios: Branch officer is refused; Loan ops is refused), "no token gives 401" (Scenario: No token)
- [x] 4.8 `nav.test.ts`: supervisor has the loan ops sidebar, no Reports, lands on `/booking`
- [x] 4.9 `lib/booking.test.ts`: `confirmBlock` returns maker for the preparer, not-supervisor for Marco on Ella's booking, none for Ella on Marco's booking (Scenario: Back office disables the action for loan ops)
- [x] 4.10 `flows.e2e-spec.ts` F1 test (Scenarios: Prepare a ready case; Happy path (F1); Full history) and F2 test (Scenario: Counter-offer terms are booked (F2)), plus `f5-home-loan.e2e-spec.ts`, still pass end to end
- [x] 4.11 Walk the back office as Marco and Ella in the app (Scenario: Back office disables the action for loan ops)
- [x] 4.12 `pnpm turbo test --force` with counts before (274) and after

## 5. Docs

- [x] 5.1 `docs/build-plan.md`: status line; section 1 roles table and known differences line; section 2 lifecycle ("different loan ops user confirms"); section 6 F1 item 4 ("Ella (loan ops)" -> supervisor), item 5 unchanged; assumption 5
- [x] 5.2 `README.md` roles table and demo users; `docs/design-notes.md` section 5 and known differences; `design-notes.pdf` not regenerated (render template not in the repo, same as E29 and E30)
- [x] 5.3 `docs/ai-evidence-log.md` new E entry
