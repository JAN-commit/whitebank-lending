# referral-approval Specification

## Purpose
Human review of referred cases: a loan officer recommends, an approver decides within their authority limit, and the
officer records borrower acceptance. Source: `docs/build-plan.md` sections 1, 2 and 6 (F2). Code:
`packages/base/src/applications/review.service.ts`.

## Requirements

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

### Requirement: Overrides need a reason
The system SHALL treat a recommendation that differs from the engine suggestion (action, amount or tenor) as an
override, and MUST reject it with `400 OVERRIDE_REASON_REQUIRED` unless it has an override reason code and a note of at
least 10 characters. The override flag and reason SHALL be stored on the recommendation.

#### Scenario: Override without a reason (F2)
- **GIVEN** Joel Reyes referred with suggestion PHP 100,000 over 36 months
- **WHEN** the officer counter-offers PHP 120,000 over 36 months without a reason code
- **THEN** the API returns `400 OVERRIDE_REASON_REQUIRED` and the case stays `REFERRED`

#### Scenario: Override with a reason
- **GIVEN** the same case
- **WHEN** the officer counter-offers PHP 120,000 over 36 months with a reason code and a note
- **THEN** status is `RECOMMENDED` and the recommendation has `isOverride = true`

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

### Requirement: Recommender cannot approve
The system MUST refuse approval with `403 MAKER_CHECKER` when the approver is the officer who made the active recommendation.

#### Scenario: Self-approval
- **GIVEN** a case recommended by user U
- **WHEN** user U calls approval
- **THEN** the API returns `403 MAKER_CHECKER`

### Requirement: Decline and return need a note
The system SHALL require a note of at least 5 characters to decline or return. Decline SHALL move the case to `DECLINED`
(terminal); return SHALL move it back to `REFERRED` and deactivate the recommendation.

#### Scenario: Return to officer
- **GIVEN** a recommended case
- **WHEN** the approver returns it with a note
- **THEN** status is `REFERRED`, the recommendation is inactive and `RETURNED_TO_OFFICER` is logged

#### Scenario: Decline without a note
- **GIVEN** a recommended case
- **WHEN** the approver declines with no note
- **THEN** the API returns `400 VALIDATION_FAILED` and the case stays `RECOMMENDED`

### Requirement: Borrower acceptance
The system SHALL let only a `LOAN_OFFICER` record borrower acceptance on an `APPROVED` case. It SHALL record a simulated
e-signature and the disclosure figures from core (amount financed, total interest, total payable, installment) in the
`BORROWER_ACCEPTED_AND_SIGNED` activity and move the case to `READY_FOR_BOOKING`.

#### Scenario: Acceptance stores the disclosure
- **GIVEN** an approved case
- **WHEN** the officer records acceptance
- **THEN** status is `READY_FOR_BOOKING` and the activity holds the envelope reference and disclosure

#### Scenario: Acceptance from the wrong state
- **GIVEN** a case in `RECOMMENDED`
- **WHEN** the officer records acceptance
- **THEN** the API returns `409 INVALID_STATE`
