## Purpose
Defines the synthetic applicants, staff users and simulator profiles the system is seeded with, so the test workbook
`WhiteBank-Test-Cases.xlsx` can be run against the app as written, and how a reset replaces older demo data.

## ADDED Requirements

### Requirement: Seeded applicants follow the test workbook
The system SHALL seed the sixteen workbook applicants as refs `A01` to `A16`, with the workbook's name, birth date,
employer, incomes, obligations and default flag, and offer each on the new application form with a suggested request.
The simulated screening SHALL match sanctions only for A03; the simulated bureau SHALL return each applicant's
workbook score and trade lines (thin file below 2 lines).

#### Scenario: Form lists the workbook applicants
- **GIVEN** a freshly seeded system
- **WHEN** a loan officer opens the new application form
- **THEN** the customer list holds exactly the sixteen workbook applicants, and Maria Santos shows age 34, Lumen Health Systems, income PHP 78,000.00 and obligations PHP 3,650.00

#### Scenario: Each seeded applicant gets the workbook's outcome
- **GIVEN** a freshly seeded system with all simulators in `normal` mode
- **WHEN** the suggested request of each of Maria Santos (A01), Joel Reyes (A02), Ramon Dizon (A03), Lito Garcia (A04), Ben Ocampo (A05), Carla Mendoza (A06), Nico Villareal (A07), Grace Uy (A08), Rafael Gomez (A09) and Hannah Lopez (A10) is submitted
- **THEN** the outcomes are, in order: approved 742 A; referred 612 C with `RF_GREY_SCORE` and `RF_THIN_FILE`; declined `KO_SANCTIONS`; declined `DC_LOW_SCORE`; declined `KO_AGE`; declined `KO_DEFAULT`; declined `KO_DTI`; approved 720 B; referred 755 A with `RF_ABOVE_AUTO_LIMIT`; referred 684 C with `RF_INCOME_MISMATCH` and `RF_GREY_SCORE`

#### Scenario: Unknown applicant is refused
- **GIVEN** a seeded system
- **WHEN** a loan officer creates an application for an applicant id that does not exist
- **THEN** the API refuses it and no application is created

### Requirement: Seeded staff users follow the test workbook
The system SHALL seed `paolo.tan` (loan officer), `rina.aquino` (approver, limit PHP 1,000,000), `liza.cruz`
(approver, limit PHP 150,000), `marco.bautista` (loan ops) and `ana.reyes` (loan ops supervisor), each signing in with
`<username>@whitebank.test` and the shared demo password. It SHALL also keep one branch officer and a second loan
officer. Each user's role and limit SHALL be enforced by the API, not by the seed alone.

#### Scenario: Workbook user signs in with their role
- **GIVEN** a freshly seeded system
- **WHEN** `liza.cruz@whitebank.test` signs in with the demo password
- **THEN** the session is an approver with a PHP 150,000 limit

#### Scenario: Removed user cannot sign in
- **GIVEN** a system reset after this change
- **WHEN** `jose.approver@whitebank.test` signs in
- **THEN** the API returns `401`

### Requirement: Reset replaces older demo data
A seed run with `--reset` SHALL remove all case data and every applicant and staff user that is no longer in the seed,
then seed the current set. A normal seed run SHALL only add or update and MUST NOT remove anything.

#### Scenario: Reset removes old applicants
- **GIVEN** a database seeded before this change, with applicant `CUST-004` and some cases
- **WHEN** the seed runs with `--reset`
- **THEN** no case and no applicant outside A01-A16 remains, and the form lists only the workbook applicants

#### Scenario: Normal seed keeps existing rows
- **GIVEN** a database with an applicant that is not in the seed
- **WHEN** the seed runs without `--reset`
- **THEN** that applicant is still there
