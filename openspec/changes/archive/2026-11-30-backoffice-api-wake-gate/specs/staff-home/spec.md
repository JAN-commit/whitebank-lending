# Spec Delta

## MODIFIED Requirements

### Requirement: Next cases to act on
The Home screen SHALL list up to five cases from the user's own queue, oldest SLA first, each with applicant, amount, status label and time left, and each opening its case. With none it SHALL show a plain empty message.

#### Scenario: Queue has cases
- **GIVEN** Paolo Tan has seven cases in his queue
- **WHEN** the Home screen loads
- **THEN** five are listed, the one closest to its SLA first, with a link to the full queue

#### Scenario: Nothing to do
- **GIVEN** an approver with no cases waiting
- **WHEN** the Home screen loads
- **THEN** it shows "Nothing waiting for you" instead of an empty table

#### Scenario: Cases cannot load
- **GIVEN** the back office opened while the API was up, and the API has since stopped
- **WHEN** the Home screen loads
- **THEN** it shows "Cannot reach the server" with a retry button
