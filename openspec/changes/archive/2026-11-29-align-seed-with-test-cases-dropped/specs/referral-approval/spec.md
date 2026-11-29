## MODIFIED Requirements

### Requirement: Approval within authority limit
The system SHALL let only an `APPROVER` approve, decline or return a `RECOMMENDED` case. Approval MUST be refused with
`403 AUTHORITY_LIMIT_EXCEEDED` when the recommended amount is above the approver's authority limit; the case stays
`RECOMMENDED` and the blocked attempt is logged as `APPROVAL_BLOCKED_AUTHORITY`. The limit used SHALL be stored on the
approval. On approval the recommended amount, tenor and the decision's rate SHALL be frozen on the application.

#### Scenario: Approver above limit, then escalation
- **GIVEN** a PHP 200,000 case recommended for approval
- **WHEN** Liza Cruz (limit PHP 150,000) approves
- **THEN** the API returns `403 AUTHORITY_LIMIT_EXCEEDED`, the case stays `RECOMMENDED` and `APPROVAL_BLOCKED_AUTHORITY` is logged
- **WHEN** Rina Aquino (limit PHP 1,000,000) approves
- **THEN** status is `APPROVED` with PHP 200,000 frozen as the approved amount

#### Scenario: Approval exactly at the limit
- **GIVEN** a counter-offer of PHP 150,000 recommended for approval
- **WHEN** Liza Cruz (limit PHP 150,000) approves
- **THEN** status is `APPROVED` with PHP 150,000 frozen as the approved amount

#### Scenario: Limit is checked against the recommended amount, not the request
- **GIVEN** a case requested at PHP 200,000 and recommended as a counter-offer of PHP 120,000
- **WHEN** Liza Cruz (limit PHP 150,000) approves
- **THEN** status is `APPROVED` with PHP 120,000 frozen as the approved amount

#### Scenario: Approving a recommended decline
- **GIVEN** a case where the officer recommended `DECLINE`
- **WHEN** the approver sends `APPROVE`
- **THEN** the API returns `409 RECOMMENDATION_IS_DECLINE`

#### Scenario: Wrong role approves
- **GIVEN** a recommended case
- **WHEN** a loan officer posts an approval
- **THEN** the API returns `403`
