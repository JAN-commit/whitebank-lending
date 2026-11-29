## MODIFIED Requirements

### Requirement: Report access by role
The system SHALL serve every report under `GET /reports/*` only to `LOAN_OFFICER`, `APPROVER`, `COLLECTIONS`,
`CREDIT_RISK`, `COMPLIANCE` and `TENANT_ADMIN` (PRD 4.1). Other roles, including `LOAN_OPS` and `LOAN_OPS_SUPERVISOR`,
MUST get `403`. A request without a valid token MUST get `401`. Reports are read-only: no report endpoint SHALL change
data or write a case activity row.

#### Scenario: Allowed role reads a report
- **GIVEN** a signed-in `CREDIT_RISK` user
- **WHEN** they call `GET /reports/funnel`
- **THEN** the API returns `200` with the funnel report

#### Scenario: Branch officer is refused
- **GIVEN** a signed-in `BRANCH_OFFICER` user
- **WHEN** they call any `GET /reports/*` endpoint
- **THEN** the API returns `403`

#### Scenario: Loan ops is refused
- **GIVEN** a signed-in `LOAN_OPS` user
- **WHEN** they call `GET /reports/decisions`
- **THEN** the API returns `403`

#### Scenario: Loan ops supervisor is refused
- **GIVEN** a signed-in `LOAN_OPS_SUPERVISOR` user
- **WHEN** they call `GET /reports/funnel`
- **THEN** the API returns `403`, and the back office sidebar shows them no Reports group

#### Scenario: No token
- **WHEN** a request to `GET /reports/portfolio` has no bearer token
- **THEN** the API returns `401`
