## Why

F3 (PRD): the officer scans the payslip, the system flags a gap against declared income, and the officer confirms
which income to use. The engine then reads `verifiedMonthlyIncomeCentavos` from the seeded applicant record, not the
payslip figure the officer just confirmed. It only works today because the simulated OCR returns that same seeded
figure. With a real OCR the decision could ignore the confirmed income, and the decision record would not show which
figure was used (house review of PR #3, 28 Nov 2026). John decided on 28 Nov 2026 to fix it in the engine inputs.

## What Changes

- When the application has a readable payslip scan (an income above zero), the decision service SHALL pass the scanned income as the verified
  income in the decision inputs. Without one, it keeps using the applicant's verified income on record.
- The decision inputs gain `applicant.verifiedIncomeSource`: `PAYSLIP_SCAN` or `APPLICANT_RECORD` (absent when no
  verified income exists). The engine ignores the field; it is for explanation and audit.
- Engine logic in `packages/decision` does not change (only an optional field is added to its input type). Mismatch, DTI and the declared-income-kept trigger already use the
  verified income from the inputs, so they follow the confirmed figure.
- Replay is unchanged: it recomputes from stored inputs, so decisions made before this change still replay to the same
  result.

## Out of scope

- No new OCR behavior or simulator change; the fake still returns the seeded figure.
- No change to the income confirmation flow, the mismatch tolerance, or the UI.
- No migration (decision inputs are stored as JSON).
