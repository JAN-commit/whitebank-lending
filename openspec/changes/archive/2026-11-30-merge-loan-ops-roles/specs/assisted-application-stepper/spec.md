## MODIFIED Requirements

### Requirement: Demo hint only in the customer catalog
The planned outcome, reason and seeded request SHALL be returned only by the customer catalog, which only branch and loan officers may read. Case lists and case details MUST NOT carry them.

#### Scenario: Demo hint stays out of cases
- **GIVEN** a submitted application
- **WHEN** a loan officer reads the case list or the case detail
- **THEN** neither response carries the demo hint; only the customer catalog does

#### Scenario: Other roles cannot read the demo hint
- **GIVEN** Rina Aquino (approver), Marco Bautista (loan operations) or Ella Reyes (loan operations)
- **WHEN** they request the customer catalog
- **THEN** the API refuses with `403` `FORBIDDEN_ROLE` and the body carries no demo hint or outcome
