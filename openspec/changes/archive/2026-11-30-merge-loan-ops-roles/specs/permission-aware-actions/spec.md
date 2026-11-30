## ADDED Requirements

### Requirement: Hide actions a role can never use
An action or navigation link the user's role can never use SHALL NOT be rendered, not even disabled.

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
- **GIVEN** any staff user is signed in to the back office
- **WHEN** the sidebar renders
- **THEN** it ends with an Integrations group whose "Simulated services" link opens the back office simulators screen

### Requirement: Maker-checker hides the second step from whoever prepared it
The user who recommended a case SHALL NOT be shown approve, decline or return on it, and SHALL see "You prepared this case. Another approver must decide." The loan operations user who prepared a booking SHALL NOT be shown confirm or retry, and SHALL see "You prepared this booking. Another loan operations user must confirm."

#### Scenario: Loan operations user prepared the booking
- **GIVEN** Ella Reyes prepared the booking of a case now in `BOOKING_PENDING_CHECK`
- **WHEN** she opens the case
- **THEN** no confirm or retry button is shown and the note reads "You prepared this booking. Another loan operations user must confirm."

#### Scenario: Recommender holds the approver role
- **GIVEN** a user whose id matches the active recommendation's officer and whose role is approver
- **WHEN** the permission decision is asked about approve on that case
- **THEN** approve, decline and return are not shown and the reason is maker-checker

#### Scenario: API still refuses the maker when called directly
- **GIVEN** Ella Reyes prepared a booking
- **WHEN** she calls the confirm booking endpoint directly
- **THEN** the API returns `403 MAKER_CHECKER` and the case is not booked

## REMOVED Requirements

### Requirement: Hide actions the role cannot use
**Reason**: A scenario described the removed supervisor note.
**Migration**: Replaced by "Hide actions a role can never use" with the same rule; a loan operations user now sees confirm on a booking another user prepared.

### Requirement: Maker-checker hides the second step from the maker
**Reason**: Its booking note and scenario named the removed supervisor role.
**Migration**: Replaced by "Maker-checker hides the second step from whoever prepared it"; the recommender rule is unchanged and the booking maker now sees "Another loan operations user must confirm."
