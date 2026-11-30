## Purpose

Who may change the mode of a simulated external service (normal, outage, timeout). Every staff user may read the modes;
only the tenant admin and the loan operations supervisor may change them.

## ADDED Requirements

### Requirement: Only tenant admin and supervisor change a simulator
Any signed-in staff user SHALL read the simulator modes. Only `TENANT_ADMIN` and `LOAN_OPS_SUPERVISOR` SHALL change a
mode; every other role MUST get `403` and the mode SHALL NOT change. Without a token the API MUST return `401`.

#### Scenario: Supervisor sets an outage
- **GIVEN** Ella Reyes (loan operations supervisor)
- **WHEN** she sets the credit bureau to `outage`
- **THEN** the API returns `200` and the bureau mode is `outage`

#### Scenario: Tenant admin sets a timeout
- **GIVEN** core banking in `normal`
- **WHEN** Leo Santiago (tenant admin) sets core banking to `timeout`
- **THEN** the API returns `200`

#### Scenario: Loan officer is refused
- **GIVEN** the credit bureau in `normal`
- **WHEN** Paolo Tan sets it to `outage`
- **THEN** the API returns `403` and the bureau stays `normal`

#### Scenario: No token
- **GIVEN** no signed-in user
- **WHEN** a request to change a mode has no token
- **THEN** the API returns `401`

#### Scenario: Unknown mode
- **GIVEN** Ella Reyes (loan operations supervisor) signed in
- **WHEN** Ella sets the credit bureau to `broken`
- **THEN** the API returns `400`
