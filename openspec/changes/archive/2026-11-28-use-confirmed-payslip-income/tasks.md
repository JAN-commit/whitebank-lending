## 1. Types

- [x] 1.1 Add optional `verifiedIncomeSource?: 'PAYSLIP_SCAN' | 'APPLICANT_RECORD'` to `DecisionInputs.applicant` in `packages/decision/src/types.ts` (engine ignores it)

## 2. Implementation

- [x] 2.1 In `packages/base/src/decision/decision.service.ts`, build `applicant.verifiedMonthlyIncomeCentavos` from `app.documentScans.PAYSLIP.incomeCentavos` when it is above zero (`PAYSLIP_SCAN`), else the applicant record (`APPLICANT_RECORD` when the record has a verified income, source omitted when it has none)

## 3. Tests (one per Scenario)

- [x] 3.1 e2e `apps/api/test/f3-branch-assisted.e2e-spec.ts`: Scenario "Scanned payslip differs from the applicant record" (set the record to PHP 80,000 after the scan; inputs show 64,000 and `PAYSLIP_SCAN`; referred with `RF_INCOME_MISMATCH`; replay matches)
- [x] 3.2 e2e: Scenario "No payslip scan uses the applicant record" (Maria, `APPLICANT_RECORD`)
- [x] 3.3 e2e: Scenario "Unreadable payslip falls back to the record" (set the stored scan income to null; inputs show the record's figure and `APPLICANT_RECORD`)
- [x] 3.5 e2e: Scenario "Declared income kept is measured against the scan" (record set to PHP 90,000; `RF_DECLARED_INCOME_KEPT` present)
- [x] 3.4 Engine unit test in `packages/decision/src/engine.spec.ts` that `verifiedIncomeSource` does not change the result

## 4. Close

- [x] 4.1 `pnpm turbo test lint --force` passes
- [x] 4.2 Design notes: say where verified income comes from (F3 lines in section 1 and the decision inputs in section 4); README if it describes OCR income
- [x] 4.3 AI evidence log entry and CHANGELOG line
- [x] 4.4 `/spec-review` and house code review clean

Verified 28 Nov 2026: `f3-branch-assisted.e2e-spec.ts` 11/11, decision 25/25; mutation check with the old decision service fails 4 of the new e2e tests.
