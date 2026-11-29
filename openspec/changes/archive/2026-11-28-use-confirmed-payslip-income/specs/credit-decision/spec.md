## ADDED Requirements

### Requirement: Verified income comes from the confirmed payslip scan
When the application has a payslip scan with a readable income (above zero), the decision SHALL use it as the
verified monthly income in the decision inputs, with `verifiedIncomeSource: PAYSLIP_SCAN`. Otherwise it SHALL use the
applicant's verified income on record, with `APPLICANT_RECORD`; with no verified income at all, the source is omitted.
Mismatch, debt-to-income and the declared-income-kept trigger SHALL use this verified income.

#### Scenario: Scanned payslip differs from the applicant record
- **GIVEN** Liza Navarro declares PHP 85,000, her payslip scan reads PHP 64,000, her applicant record says PHP 80,000,
  and the officer confirms the verified income
- **WHEN** the application is submitted
- **THEN** the decision inputs show verified income PHP 64,000 with source `PAYSLIP_SCAN`, the case is referred with
  `RF_INCOME_MISMATCH`, and replay matches

#### Scenario: No payslip scan uses the applicant record
- **GIVEN** Maria Santos with no payslip scan and a verified income on record
- **WHEN** the application is submitted
- **THEN** the decision inputs use the record's verified income with source `APPLICANT_RECORD`

#### Scenario: Unreadable payslip falls back to the record
- **GIVEN** an applicant with a verified income on record and a payslip scan that returned no income
- **WHEN** the application is submitted
- **THEN** the decision inputs use the record's verified income with source `APPLICANT_RECORD`, not a missing value

#### Scenario: Declared income kept is measured against the scan
- **GIVEN** Liza Navarro declares PHP 85,000, her payslip scan reads PHP 64,000, her applicant record says PHP 90,000,
  and the officer keeps the declared income
- **WHEN** the application is submitted
- **THEN** the case is referred with `RF_DECLARED_INCOME_KEPT`, because the declared income is above the scanned income
