## MODIFIED Requirements

### Requirement: Hide actions a role can never use
An action or navigation link the user's role can never use SHALL NOT be rendered, not even disabled. The restored roles
(compliance, credit risk, tenant admin, collections) see only the screens their role can open. The Simulated services
link stays open to every staff role (demo control, design D7).

#### Scenario: Loan officer on a recommended case
- **GIVEN** the loan officer Paolo Tan opens a case in `RECOMMENDED`
- **WHEN** the case detail screen renders
- **THEN** no approve, decline or return button is in the page

#### Scenario: Loan operations user on a booking another user prepared
- **GIVEN** Marco Bautista (loan operations) on a case in `BOOKING_PENDING_CHECK` whose booking Ella Reyes prepared
- **WHEN** the case detail screen renders
- **THEN** the confirm booking button is in the page and no supervisor note is shown

#### Scenario: Navigation for an approver
- **GIVEN** the approver Rina Aquino is signed in
- **WHEN** the sidebar renders
- **THEN** it has no new application, booking or disbursement link

#### Scenario: Simulated services link for every role
- **GIVEN** any staff user is signed in to the back office, the restored roles included
- **WHEN** the sidebar renders
- **THEN** it ends with an Integrations group whose "Simulated services" link opens the back office simulators screen

#### Scenario: Navigation for the restored roles
- **GIVEN** Diane Yu (compliance), Celia Ortiz (credit risk) or Jun Ramos (collections) is signed in
- **WHEN** the sidebar renders
- **THEN** it shows only the screens their role can open, with no new application, approval or booking link
