# Tasks

## 1. Contracts and types

- [ ] 1.1 `packages/contracts/src/bureau.ts`: add optional `score?: number | null` to `BureauReport`; `pnpm --filter @whitebank/contracts build` passes
- [ ] 1.2 `packages/decision/src/types.ts`: add optional `scoreSource` and `dtiMethod` to `RuleSetConfig` (missing = current behavior); typecheck passes

## 2. Implementation

- [ ] 2.1 `packages/decision/src/engine.ts`: `REGULAR_INSTALLMENT_EXACT` DTI (regular installment, exact integer knockout, `dtiPct` to hundredths half-up, same method in `suggest`) and `BUREAU` score source (score from report; no score = refer with `RF_THIN_FILE`, no band); old paths untouched; `ENGINE_VERSION` unchanged
- [ ] 2.2 `packages/decision/src/rule-set.pl-rs-3.ts`: PL-RS-3 = PL-RS-2 policy with `scoreSource: 'BUREAU'`, `dtiMethod: 'REGULAR_INSTALLMENT_EXACT'`, `maxDtiPct` 40, `affordabilityRateBp` 180, scorecard version `PL-SC-BUREAU`; append to `RULE_SETS` and make it `ACTIVE_RULE_SET`
- [ ] 2.3 `packages/base/src/decision/decision.service.ts`: screen first; on a sanctions match do not call the bureau and store `bureauError: 'SKIPPED_SANCTIONS'`
- [ ] 2.4 `packages/fixtures/src/seed-data.ts`: users per the workbook (keep Grace Lim branch officer and Andrea Lim; drop Jose, Teodoro, Ella), applicants A01-A16 with demo hints from the workbook test cases, per-applicant bureau profiles (score, trade lines, THIN when below 2), KYC profiles (A03 sanctions)
- [ ] 2.5 `apps/api/src/simulators/fake-credit-bureau.ts` returns the profile score; `fake-kyc-aml.ts` unchanged beyond the new profiles; existing fake specs pass
- [ ] 2.6 `apps/api/src/seed/seed.ts`: `resetAndSeed` deletes applicants and users not in the seed; `seed` unchanged
- [ ] 2.7 `apps/api/test/helpers.ts`, existing e2e specs and `apps/api/scripts/demo-cases.mjs`: switch to new refs and users; `pnpm turbo test --force` passes

## 3. Tests (one per Scenario)

- [ ] 3.1 engine unit: "Sanctions match during a bureau outage" and "Several knockouts at once" still pass under PL-RS-3
- [ ] 3.2 e2e: "Sanctions match skips the bureau" (Ramon Dizon; inputs `bureau` null, `bureauError` `SKIPPED_SANCTIONS`, no score)
- [ ] 3.3 engine unit: "Debt-to-income above 40% declines (RUL-05)" (Nico, 42.86%)
- [ ] 3.4 engine unit: "Debt-to-income exactly 40% passes (RUL-06)" (Grace Uy, 40.00%, 720 B approve)
- [ ] 3.5 engine unit: "One centavo over 40% declines" (obligations PHP 5,083.35)
- [ ] 3.6 engine unit: "Debt-to-income display rounds half-up (RUL-07)" (Rafael, 27.26%)
- [ ] 3.7 engine unit: "Older rule sets replay unchanged" (fixed PL-RS-2 inputs give the stored result deep-equal, incl. `engineVersion`)
- [ ] 3.8 engine unit: "Low score" and e2e "Low bureau score declines (RUL-02)" (Lito Garcia)
- [ ] 3.9 e2e: "Bureau score is used (F1)" (Maria 742 A, 16.15%, inputs hold the score)
- [ ] 3.10 engine unit: "No bureau hit refers"
- [ ] 3.11 e2e: "Sanctions decline writes case activity" and "Sanctions match from screening declines" (Ramon Dizon)
- [ ] 3.12 e2e: "Screening outage goes to manual review, then retry decides", "Screening timeout behaves like an outage", "Screening and bureau both unavailable" (Maria)
- [ ] 3.13 e2e: "Knockout still declines during a screening outage" (Ben Ocampo)
- [ ] 3.14 e2e: "Identity not verified refers" and "Applicant unknown to the screening service" (test inserts a non-seeded applicant)
- [ ] 3.15 e2e: "Approver above limit, then escalation" (Liza Cruz 403 at PHP 200,000, Rina approves), "Approval exactly at the limit" (PHP 150,000), "Limit is checked against the recommended amount, not the request" (Joel counter-offer PHP 120,000), "Approving a recommended decline", "Wrong role approves"
- [ ] 3.16 e2e: loan-booking Scenarios with Ana as supervisor: "Prepare a ready case", "Supervisor prepares", "Wrong role prepares", "Maker confirms own booking (F1)", "Supervisor confirms own booking", "Happy path (F1)", "Counter-offer terms are booked (F2)", every Scenario of "Confirm is idempotent", "Loan ops confirms a booking someone else prepared", "Loan ops retries a failed booking", "Loan ops on a case it cannot view", "Other role confirms", "Refusal before replay"
- [ ] 3.17 backoffice test: "Back office disables the action for loan ops" still passes with the new users
- [ ] 3.18 e2e `apps/api/test/demo-data.e2e-spec.ts`: "Form lists the workbook applicants" (catalog has exactly A01-A16; Maria's details)
- [ ] 3.19 e2e: "Each seeded applicant gets the workbook's outcome" (A01-A10 table)
- [ ] 3.20 e2e: "Unknown applicant is refused"
- [ ] 3.21 e2e: "Workbook user signs in with their role" (liza.cruz, approver, PHP 150,000)
- [ ] 3.22 e2e: "Removed user cannot sign in" (jose.approver 401 after reset)
- [ ] 3.23 e2e: "Reset removes old applicants" (insert `CUST-004` and a case, reset, only A01-A16 remain)
- [ ] 3.24 e2e: "Normal seed keeps existing rows"

## 4. Docs and close

- [ ] 4.1 README: demo users, applicants table, `seed -- --reset` step
- [ ] 4.2 `docs/design-notes.md`: PL-RS-3 (bureau score, DTI method, sanctions before bureau, engine version kept); `docs/build-plan.md` persona names flagged to John before editing
- [ ] 4.3 New ADR if John agrees the rule-set-option pattern is a lasting rule; otherwise note it in design notes
- [ ] 4.4 `docs/ai-evidence-log.md` entry (what the AI did, what John decided: full alignment, bureau score, skip Dan)
- [ ] 4.5 Reseed the local DB with `--reset` and walk Maria, Joel, Nico and Grace Uy on `http://localhost:3100/applications/new`
- [ ] 4.6 `pnpm turbo test lint --force` passes; `/spec-review` and `/code-review` clean

## Workflow follow-up

- `/wb-done`, `/opsx:archive`, PR `feat: align demo data and rules with the test workbook (align-seed-with-test-cases)`
