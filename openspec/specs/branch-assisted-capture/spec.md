# branch-assisted-capture Specification

## Purpose

PRD F3: a branch or loan officer scans the applicant's government ID and payslip on a draft through the simulated OCR
service; when the payslip income differs from the declared income beyond the rule set tolerance, the officer must
choose which income to use before the case can be submitted.

## Requirements

### Requirement: Scan a document on a draft
`BRANCH_OFFICER` and `LOAN_OFFICER` SHALL scan a `GOVERNMENT_ID` or `PAYSLIP` on a `DRAFT` application. The ID scan
SHALL return the full name, birth date and a masked ID number; the payslip scan SHALL return the employer and monthly
income, or no income when unreadable. Each scan SHALL be stored on the draft as a case document and logged as
`DOCUMENT_SCANNED`. If the OCR service is in outage or timeout the API SHALL return `503` and record nothing.

#### Scenario: Grace scans Liza's payslip (F3)
- **GIVEN** Grace Lim (branch officer) with Liza Navarro's draft, declared income PHP 85,000
- **WHEN** she scans the payslip
- **THEN** the scan shows PHP 64,000 monthly income, the draft is flagged as an income mismatch, and `DOCUMENT_SCANNED` is logged

#### Scenario: OCR outage
- **GIVEN** the OCR simulator in `outage` mode
- **WHEN** Grace scans the payslip
- **THEN** the API returns `503` and the draft has no scan

#### Scenario: Scan after submit
- **GIVEN** a submitted application
- **WHEN** Grace scans a document on it
- **THEN** the API returns `409`

#### Scenario: Approver scans
- **GIVEN** Liza Navarro's draft and Rina Aquino (approver) signed in
- **WHEN** Rina Aquino scans a document on a draft
- **THEN** the API returns `403`

#### Scenario: Unknown document type
- **GIVEN** Grace Lim with Liza Navarro's draft
- **WHEN** Grace scans with the document type `PASSPORT_PHOTO`
- **THEN** the API returns `400` with a field error on `document`

### Requirement: A new payslip scan clears the income choice
A new payslip scan SHALL clear an earlier income choice, so the officer confirms again against the new figure.

#### Scenario: Rescan after a choice
- **GIVEN** Liza Navarro's draft where Grace chose `DECLARED`
- **WHEN** Grace scans the payslip again
- **THEN** the draft has no income choice and submit returns `400` until she chooses again

### Requirement: Income mismatch must be confirmed before submit
A mismatch exists when the payslip income is above zero and differs from the declared income by more than the rule set
tolerance (15% in `PL-RS-2`). With a mismatch and no choice, submit MUST return `400` with a field error on the income
choice naming both amounts. The officer SHALL choose `VERIFIED` or `DECLARED`; the choice SHALL be logged as
`INCOME_CONFIRMED` with both amounts and the gap. Choosing when there is no mismatch MUST return `400`.

#### Scenario: Submit without a choice
- **GIVEN** Liza Navarro's draft with the mismatch
- **WHEN** Grace submits
- **THEN** the API returns `400` and the message names PHP 64,000 and PHP 85,000

#### Scenario: Keep the declared income
- **GIVEN** Grace chose `DECLARED` and submitted
- **WHEN** the decision runs
- **THEN** affordability uses PHP 85,000 and the case is `REFERRED` with `RF_INCOME_MISMATCH` and `RF_DECLARED_INCOME_KEPT`

#### Scenario: Choice without a mismatch
- **GIVEN** Maria Santos' draft with no payslip mismatch
- **WHEN** an income choice is sent
- **THEN** the API returns `400` "There is no income mismatch to confirm. Scan the payslip first."

#### Scenario: Unreadable payslip blocks nothing
- **GIVEN** a payslip scan with no readable income
- **WHEN** the draft is submitted
- **THEN** submit is accepted and the decision uses the applicant's record income

### Requirement: Assisted capture screen
The new application screen SHALL let branch and loan officers scan the ID and payslip, show the scanned fields, show
the mismatch with both amounts and require a choice before Submit is enabled, and show a plain message when OCR is
unavailable.

#### Scenario: Mismatch choice on screen
- **GIVEN** Grace scanned Liza's payslip
- **WHEN** the screen shows the mismatch
- **THEN** Submit is disabled until she picks "Use payslip income" or "Keep declared income"

#### Scenario: OCR unavailable on screen
- **GIVEN** the OCR simulator in `outage` mode and Grace on the new application screen
- **WHEN** she scans the payslip
- **THEN** the screen says the document reader is unavailable and to try again, with no raw code, and the draft is unchanged
