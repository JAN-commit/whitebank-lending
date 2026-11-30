# permission-aware-actions Specification

## Purpose

Staff screens show a signed-in user only the case actions and navigation they can use, and a short note when a rule stops them. This is cosmetic: the API stays the gate for every role, state, maker-checker and authority rule.

## Requirements

### Requirement: One permission decision for every screen
Whether a case action is shown SHALL be decided in one place from the signed-in user's role, id and authority limit and the case's status, active recommendation and booking. Screens MUST NOT add their own checks. It SHALL use only data the API already returns.

#### Scenario: Same answer on every screen
- **GIVEN** a loan officer and a case in `RECOMMENDED`
- **WHEN** the case detail screen and the approvals list ask whether approve is shown
- **THEN** both get "not shown" from the same decision

### Requirement: Hide actions that do not fit the case status
An action SHALL be shown only in the case statuses where the API accepts it.

#### Scenario: No booking before approval
- **GIVEN** a loan operations user on a case in `RECOMMENDED`
- **WHEN** the case detail screen renders
- **THEN** no prepare booking or confirm booking button is in the page

#### Scenario: No approve when the officer recommended decline
- **GIVEN** Rina Aquino on a case in `RECOMMENDED` whose active recommendation is `DECLINE`
- **WHEN** the case detail screen renders
- **THEN** decline and return are shown and approve is not

#### Scenario: Declined case is read-only
- **GIVEN** any user on a case in `DECLINED`
- **WHEN** the case detail screen renders
- **THEN** no case action button is in the page

### Requirement: Authority limit hides the approval decision
When the active recommendation's amount is above the approver's authority limit, approve, decline and return SHALL NOT be shown, and the screen SHALL show "Above your approval limit. Needs a higher approver." At or below the limit they SHALL be shown.

#### Scenario: Above the limit
- **GIVEN** Miguel Torres (limit PHP 150,000) and a case recommended at PHP 400,000
- **WHEN** he opens the case
- **THEN** approve, decline and return are not shown and the limit note is shown

#### Scenario: Exactly at the limit
- **GIVEN** Miguel Torres and a case recommended at PHP 150,000
- **WHEN** he opens the case
- **THEN** approve, decline and return are shown

#### Scenario: API still refuses an over-limit approval when called directly
- **GIVEN** Miguel Torres and a case recommended at PHP 400,000
- **WHEN** he calls the approval endpoint directly with `APPROVE`
- **THEN** the API returns `403 AUTHORITY_LIMIT_EXCEEDED` and the case stays `RECOMMENDED`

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
