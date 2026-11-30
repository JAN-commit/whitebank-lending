## REMOVED Requirements

### Requirement: Hide actions the role cannot use
**Reason**: Its scenario "Simulated services link for every role" no longer holds: only the tenant admin and the loan
operations supervisor change simulators (`simulator-control`, John, 30 Nov 2026). Replaced by "Hide actions and links
the role cannot use", which keeps the other scenarios unchanged.
**Migration**: None.

## ADDED Requirements

### Requirement: Hide actions and links the role cannot use
An action or navigation link the user's role can never use SHALL NOT be rendered, not even disabled.

#### Scenario: Loan officer on a recommended case
- **GIVEN** the loan officer Paolo Tan opens a case in `RECOMMENDED`
- **WHEN** the case detail screen renders
- **THEN** no approve, decline or return button is in the page

#### Scenario: Loan operations user who is not a supervisor
- **GIVEN** Marco Bautista (loan operations) on a case in `BOOKING_PENDING_CHECK`
- **WHEN** the case detail screen renders
- **THEN** no confirm booking button is in the page and the note reads "Only a loan operations supervisor can confirm a booking"

#### Scenario: Navigation for an approver
- **GIVEN** the approver Rina Aquino is signed in
- **WHEN** the sidebar renders
- **THEN** it has no new application, booking or disbursement link

#### Scenario: Simulated services link for the roles that change simulators
- **GIVEN** Ella Reyes (loan operations supervisor) or Leo Santiago (tenant admin) is signed in to the back office
- **WHEN** the sidebar renders
- **THEN** it ends with an Integrations group whose "Simulated services" link opens the back office simulators screen

#### Scenario: No simulated services link for other roles
- **GIVEN** Paolo Tan (loan officer) is signed in
- **WHEN** the sidebar renders
- **THEN** there is no "Simulated services" link

#### Scenario: Navigation for the restored roles
- **GIVEN** Diane Yu (compliance), Celia Ortiz (credit risk) or Jun Ramos (collections) is signed in
- **WHEN** the sidebar renders
- **THEN** it shows only the screens their role can open, with no new application, approval or booking link
