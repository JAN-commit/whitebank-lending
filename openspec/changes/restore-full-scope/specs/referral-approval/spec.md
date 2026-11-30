## MODIFIED Requirements

### Requirement: Officer recommendation
The system SHALL let only a `LOAN_OFFICER` recommend `APPROVE`, `DECLINE` or `COUNTER_OFFER` on a `REFERRED` case,
moving it to `RECOMMENDED`. `APPROVE` MUST use the requested terms; different terms MUST be sent as `COUNTER_OFFER`. A
counter-offer MUST include amount and tenor within product limits. A new recommendation SHALL deactivate the previous
one. On a secured case it MUST also pass the collateral and LTV checks (`home-loan-committee`).

#### Scenario: Counter-offer outside product limits
- **GIVEN** a referred case
- **WHEN** the officer counter-offers PHP 10,000
- **THEN** the API returns `400 VALIDATION_FAILED` with a field error on `amountCentavos`

#### Scenario: APPROVE with changed terms
- **GIVEN** a referred case for PHP 200,000
- **WHEN** the officer sends `APPROVE` with PHP 150,000
- **THEN** the API returns `400 VALIDATION_FAILED`

#### Scenario: Wrong role recommends
- **GIVEN** a referred case
- **WHEN** a loan ops user or an approver posts a recommendation
- **THEN** the API returns `403`

#### Scenario: Secured case without appraisal
- **GIVEN** Carlo Mendoza's referred home loan with no appraisal
- **WHEN** Paolo Tan recommends approval
- **THEN** the API returns `409 COLLATERAL_REQUIRED`

### Requirement: Approval within authority limit
Only an `APPROVER` SHALL approve, decline or return a `RECOMMENDED` unsecured case. Approval above the approver's
authority limit MUST get `403 AUTHORITY_LIMIT_EXCEEDED`; the case stays `RECOMMENDED` and `APPROVAL_BLOCKED_AUTHORITY`
is logged. The limit used SHALL be stored on the approval. On approval the recommended amount, tenor and rate SHALL be
frozen on the application. A single approve, decline or return on a secured case MUST get `409 COMMITTEE_REQUIRED`.

#### Scenario: Approver above limit, then escalation
- **GIVEN** a PHP 400,000 case recommended for approval
- **WHEN** Miguel Torres (limit PHP 150,000) approves
- **THEN** the API returns `403 AUTHORITY_LIMIT_EXCEEDED`, the case stays `RECOMMENDED` and `APPROVAL_BLOCKED_AUTHORITY` is logged
- **WHEN** Rina Aquino (limit PHP 1,000,000) approves
- **THEN** status is `APPROVED` with PHP 400,000 frozen as the approved amount

#### Scenario: Approving a recommended decline
- **GIVEN** a case where the officer recommended `DECLINE`
- **WHEN** the approver sends `APPROVE`
- **THEN** the API returns `409 RECOMMENDATION_IS_DECLINE`

#### Scenario: Wrong role approves
- **GIVEN** a recommended case
- **WHEN** a loan officer posts an approval
- **THEN** the API returns `403`

#### Scenario: Single approval of a home loan
- **GIVEN** a recommended home loan case
- **WHEN** Rina Aquino (limit PHP 1,000,000) posts a single approval
- **THEN** the API returns `409 COMMITTEE_REQUIRED` and the case stays `RECOMMENDED`

#### Scenario: Single decline of a home loan
- **GIVEN** a recommended home loan case
- **WHEN** Rina Aquino posts a single decline
- **THEN** the API returns `409 COMMITTEE_REQUIRED`
