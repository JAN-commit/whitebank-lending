# partner-intake Specification

## Purpose

PRD F4: branch and loan officers turn a partner employer's spreadsheet or an emailed application bundle into draft
applications, read by the simulated OCR service, with row flags and row errors that never block the other rows.

## Requirements

### Requirement: Partner spreadsheet creates one draft per row
`BRANCH_OFFICER` and `LOAN_OFFICER` SHALL send a simulated `xlsx` or `csv` file (name, type, declared size up to 10
MB; real upload stays deferred). Each readable row SHALL create one personal loan `DRAFT` with channel `EMAIL_INTAKE`,
keeping its flags, source and the file as a case document. A row that cannot be matched to a customer or breaks the one-open-application rule SHALL be a
row error that does not block other rows. An OCR outage or timeout SHALL return `503` and create nothing.

#### Scenario: Cordillera Foods spreadsheet (F4)
- **GIVEN** the sample file `cordillera-foods-hr-loan-requests-nov2026.xlsx` with rows for Hannah Lopez, Mark Dela Cruz and Ana Dizon, Ana's row missing the government ID number, and none of the three has an open application (the e2e database is seeded without demo cases)
- **WHEN** Paolo Tan uploads it
- **THEN** three drafts are created, Ana's carries the flag "Government ID number missing", and there are no row errors

#### Scenario: Same file again
- **GIVEN** the drafts from the first upload are still open
- **WHEN** Paolo uploads the same file again
- **THEN** no draft is created and each row has an error saying the customer already has an open application

#### Scenario: Wrong file type and size
- **GIVEN** Paolo Tan (loan officer) on the spreadsheet intake
- **WHEN** Paolo uploads `payslip.heic` to the spreadsheet intake, or a 38 MB file
- **THEN** the API returns `400` with "HEIC files are not accepted here" or "Files must be 10 MB or smaller"

#### Scenario: OCR outage on intake
- **GIVEN** the OCR simulator in `outage` mode
- **WHEN** Paolo uploads the spreadsheet
- **THEN** the API returns `503` and no draft is created

#### Scenario: Approver uploads
- **GIVEN** Rina Aquino (approver) signed in
- **WHEN** Rina Aquino uploads a spreadsheet
- **THEN** the API returns `403`

### Requirement: Email bundle creates one draft
`BRANCH_OFFICER` and `LOAN_OFFICER` SHALL send a simulated `pdf`, `jpg`, `jpeg`, `png` or `eml` bundle that creates one draft
with the extracted fields and flags. Consents MUST NOT be taken from the file. A bundle whose customer cannot be matched
MUST return `400`.

#### Scenario: Email with a low-confidence field
- **GIVEN** Paolo Tan and the sample file `paulo.esguerra-application.eml`, with Paulo Esguerra having no open application
- **WHEN** Paolo uploads `paulo.esguerra-application.eml`
- **THEN** one draft is created for Paulo Esguerra with the flags "Tenor read at 71% confidence" and "Consent form missing", and no consent is recorded

#### Scenario: Email for an unknown customer
- **GIVEN** Paolo Tan and an email bundle whose sender matches no customer record
- **WHEN** he uploads it
- **THEN** the API returns `400` and no draft is created

#### Scenario: Email bundle by an approver
- **GIVEN** Rina Aquino (approver) signed in
- **WHEN** she uploads `paulo.esguerra-application.eml`
- **THEN** the API returns `403`

### Requirement: Intake screen
The back office SHALL give branch and loan officers an Intake screen with "Upload partner spreadsheet" and "Upload
email" (simulated file picker from the sample files), and show the created drafts with flags and links, and the row
errors.

#### Scenario: Results on screen
- **GIVEN** Paolo on the Intake screen
- **WHEN** he uploads the Cordillera Foods file
- **THEN** the screen lists three drafts with links, and Ana Dizon's row shows its flag

#### Scenario: Flags on the draft
- **GIVEN** Ana Dizon's draft created from the Cordillera Foods file
- **WHEN** Paolo opens it to complete it
- **THEN** the case shows "Flagged by the document reader" with "Government ID number missing", and once the case is submitted the warning is no longer shown

#### Scenario: Approver has no Intake link
- **GIVEN** Rina Aquino (approver) signed in
- **WHEN** the sidebar renders
- **THEN** there is no Intake link, and opening `/intake` directly shows the not-allowed message from the API
