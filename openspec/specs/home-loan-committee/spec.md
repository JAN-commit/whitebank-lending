# home-loan-committee Specification

## Purpose

PRD F5: a secured home loan is always referred, needs registered and appraised collateral within the LTV limit,
is decided by a three-member credit committee instead of a single approver, and is booked on an amortizing schedule
after the lien, insurance and committee conditions are done.

## Requirements

### Requirement: Home loan product and referral
The system SHALL offer a secured home loan product (PHP 1,000,000 to PHP 15,000,000, 60 to 240 months, 8.00% a year
amortizing, LTV limit 80%, no automatic approval). Every home loan decision that is not declined SHALL refer with
`RF_SECURED_COMMITTEE`. Affordability SHALL use the amortizing installment.

#### Scenario: Carlo's home loan refers (F5)
- **GIVEN** Carlo Mendoza applies for PHP 4,500,000 over 180 months
- **WHEN** the application is submitted
- **THEN** the case is `REFERRED` with grade B and reasons `RF_ABOVE_AUTO_LIMIT` and `RF_SECURED_COMMITTEE`

#### Scenario: Home loan amount outside limits
- **GIVEN** Paolo Tan creating a home loan draft for Carlo Mendoza
- **WHEN** a home loan draft asks for PHP 500,000
- **THEN** the API returns `400` with a field error on the amount

### Requirement: Collateral, appraisal and LTV
Only `LOAN_OFFICER` SHALL register one collateral on a referred secured case and request its appraisal from the
simulated appraisal service, which stores the value and the LTV in tenths of a percent, rounded half up. Registration logs
`COLLATERAL_REGISTERED` and appraisal logs `APPRAISAL_RECEIVED`. Registering
collateral on a personal loan MUST get `409 NOT_SECURED`. An appraisal outage MUST return `503` with no value stored.

#### Scenario: Appraisal stores the LTV
- **GIVEN** Carlo's collateral "TCT No. 004-2019-018842" registered by Paolo Tan
- **WHEN** Paolo requests the appraisal
- **THEN** the value is PHP 5,600,000 and `APPRAISAL_RECEIVED` is logged with LTV 80.4%

#### Scenario: Appraisal outage
- **GIVEN** the appraisal simulator in `outage` mode
- **WHEN** Paolo requests the appraisal
- **THEN** the API returns `503` and the collateral has no value

#### Scenario: Wrong role registers collateral
- **GIVEN** Carlo Mendoza's `REFERRED` home loan case
- **WHEN** Rina Aquino registers collateral
- **THEN** the API returns `403`

#### Scenario: Collateral on a personal loan
- **GIVEN** Joel Reyes' `REFERRED` personal loan case
- **WHEN** Paolo registers collateral on Joel Reyes' personal loan
- **THEN** the API returns `409 NOT_SECURED`

### Requirement: Recommendation within the LTV limit
A recommendation on a secured case without an appraisal MUST get `409 COLLATERAL_REQUIRED`. A recommendation whose LTV
is above the limit MUST get `400 LTV_ABOVE_LIMIT` with the LTV, the limit and the largest amount within it (rounded down
to PHP 100,000). LTV exceptions are not offered (deferred).

#### Scenario: Recommend before appraisal
- **GIVEN** Carlo's case with collateral but no appraisal
- **WHEN** Paolo recommends approval
- **THEN** the API returns `409 COLLATERAL_REQUIRED`

#### Scenario: LTV above the limit
- **GIVEN** Carlo's collateral "TCT No. 004-2019-018842" appraised at PHP 5,600,000
- **WHEN** Paolo recommends approval of PHP 4,500,000
- **THEN** the API returns `400 LTV_ABOVE_LIMIT` with LTV 80.4%, limit 80% and maximum PHP 4,400,000

#### Scenario: Counter-offer within the limit
- **GIVEN** Carlo's collateral appraised at PHP 5,600,000
- **WHEN** Paolo recommends a counter-offer of PHP 4,400,000 with reason `OVR_RISK_CONCERN` and the note "LTV above 80% at the requested amount"
- **THEN** the case is `RECOMMENDED`

### Requirement: Credit committee decides secured loans
A recommended secured case SHALL be decided by committee: each `APPROVER` votes once (`APPROVE`,
`APPROVE_WITH_CONDITIONS`, `DECLINE`), logged as `COMMITTEE_VOTE`. At three votes the majority SHALL decide (approve
with conditions counts as approve), minutes SHALL be stored as a case document, and the case SHALL move to `APPROVED`
(`COMMITTEE_APPROVED`) or `DECLINED` (`COMMITTEE_DECLINED` and a borrower notice).

#### Scenario: Committee approves with conditions
- **GIVEN** Carlo's case `RECOMMENDED` at PHP 4,400,000
- **WHEN** Rina Aquino approves with conditions "Submit updated title", Ben Castro approves and Miguel Torres approves
- **THEN** the case is `APPROVED` at PHP 4,400,000 with the condition, and committee minutes are stored

#### Scenario: Committee declines
- **GIVEN** Carlo's case `RECOMMENDED` with no votes
- **WHEN** two of three votes are `DECLINE`
- **THEN** the case is `DECLINED` and `BORROWER_NOTIFIED` is logged

### Requirement: Any approver may vote
Any `APPROVER` SHALL vote on a committee case whatever their single-approval authority limit: the authority of a
secured decision is the three-vote committee, not one approver's limit (John, 30 Nov 2026).

#### Scenario: Approver below the amount votes
- **GIVEN** Carlo's case `RECOMMENDED` at PHP 4,400,000
- **WHEN** Miguel Torres (limit PHP 150,000) votes `APPROVE`
- **THEN** the vote is recorded and counts toward the quorum

### Requirement: Committee vote errors
A single approval of a secured case MUST get `409 COMMITTEE_REQUIRED`; a second vote by the same approver MUST get
`409 ALREADY_VOTED`; a vote after the decision MUST get `409`; a non-approver MUST get `403`; conditions shorter than 5
characters MUST get `400`.

#### Scenario: Single approval refused
- **GIVEN** Carlo's case `RECOMMENDED`
- **WHEN** Rina posts a normal approval on Carlo's case
- **THEN** the API returns `409 COMMITTEE_REQUIRED`

#### Scenario: Vote twice
- **GIVEN** Rina Aquino already voted on Carlo's case
- **WHEN** Rina votes again
- **THEN** the API returns `409 ALREADY_VOTED`

#### Scenario: Conditions too short
- **GIVEN** Carlo's case `RECOMMENDED`
- **WHEN** Ben Castro votes `APPROVE_WITH_CONDITIONS` with "ok"
- **THEN** the API returns `400`

#### Scenario: Loan officer votes
- **GIVEN** Carlo's case `RECOMMENDED` after Paolo Tan's recommendation
- **WHEN** Paolo votes
- **THEN** the API returns `403`

#### Scenario: Vote after the decision
- **GIVEN** Carlo's case already `APPROVED` by three votes
- **WHEN** another approver votes
- **THEN** the API returns `409`

### Requirement: Committee screen
The back office SHALL give approvers a Committee screen with counts (waiting for votes, votes cast, decided) and the
recommended secured cases with "n of 3" votes; voting SHALL be on the case screen. The register collateral dialog SHALL
pick from the synthetic sample properties the API lists (`GET /catalog/sample-properties`, read only, `LOAN_OFFICER`).

#### Scenario: Committee list
- **GIVEN** Carlo's case with one vote
- **WHEN** Ben Castro opens the Committee screen
- **THEN** the case shows "1 of 3"

#### Scenario: Loan officer has no Committee link
- **GIVEN** Paolo Tan (loan officer) signed in
- **WHEN** the sidebar renders
- **THEN** there is no Committee link
