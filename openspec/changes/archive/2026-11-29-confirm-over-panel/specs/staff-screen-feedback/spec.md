# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Toast for every action outcome`
- TO: `### Requirement: Clear outcome after every action`

## MODIFIED Requirements

### Requirement: Clear outcome after every action
After a confirmed case action succeeds, the result modal SHALL report it and no success toast SHALL show. A failure SHALL show a toast with the plain-language title and keep the details in the dialog's or form's banner. Success on a screen that is not a case action (saving a draft, submitting an application, switching a simulator) SHALL show a toast naming the outcome. Raw error codes MUST NOT appear.

#### Scenario: Booking succeeds
- **GIVEN** a supervisor confirms a booking
- **WHEN** the API books and disburses the loan
- **THEN** the result modal says the loan was booked and disbursed with its core reference, and no success toast shows

#### Scenario: Booking fails while core banking is down
- **GIVEN** the core banking simulator is in outage
- **WHEN** a supervisor confirms a booking
- **THEN** a toast says "Booking failed", the banner explains it, and `BOOKING_FAILED` is not shown

### Requirement: Keyboard and screen reader access
Every control SHALL be reachable and usable by keyboard with a visible focus ring, every field SHALL have a label, and a dialog SHALL keep focus inside it while open and return focus to the button that opened it. A dialog that no button opened, or whose opener is gone when it closes, SHALL return focus to the page heading.

#### Scenario: Dialog focus
- **GIVEN** a keyboard user presses approve
- **WHEN** the dialog opens and they press Tab repeatedly, then Escape
- **THEN** focus stays inside the dialog and returns to the approve button after it closes

#### Scenario: Focus after a dialog with no opener
- **GIVEN** a result modal is open after a confirmed action and the action's button is no longer shown
- **WHEN** the user presses Tab repeatedly, then Done
- **THEN** focus stays inside the modal and moves to the case heading after it closes

## REMOVED Requirements

### Requirement: Dialogs never stack
**Reason**: Andrei found the confirmation that replaces the form inside the panel unclear as a confirmation (29 Nov 2026). Replaced by "Confirmation opens over the action panel".
**Migration**: None. The confirmation content and the rule that nothing is sent before Confirm are unchanged.

## ADDED Requirements

### Requirement: Confirmation opens over the action panel
When an action's form is open in a panel dialog, its confirmation SHALL open as a separate modal on top of the panel, with the panel and what was entered still open behind it. Cancel or Escape SHALL close only the confirmation and send nothing. A confirmed request that succeeds SHALL close both dialogs; a refused one SHALL close only the confirmation.

#### Scenario: Request documents opens a confirmation on top
- **GIVEN** Paolo Tan has the Request documents panel open on APP-1022 with documents ticked
- **WHEN** he presses Request documents
- **THEN** a second dialog with the applicant, application and documents opens over the panel, the panel stays open behind it, and no request has been sent

#### Scenario: Escape closes only the confirmation
- **GIVEN** that confirmation is open
- **WHEN** Paolo presses Escape
- **THEN** the confirmation closes, the panel is still open with what he entered, focus is on its Request documents button, and nothing was sent

#### Scenario: Approve opens a confirmation over the decision panel
- **GIVEN** Rina Aquino has the decision panel open on a case recommended within her authority
- **WHEN** she presses Approve
- **THEN** a confirmation with the applicant's name, the amount in PHP and the tenor opens over the panel, and no request has been sent

#### Scenario: Confirmed action closes both
- **GIVEN** the approve confirmation is open over the decision panel
- **WHEN** Rina confirms and the API accepts it
- **THEN** both dialogs close and the result modal shows

#### Scenario: Refused action keeps the panel
- **GIVEN** a confirmation is open over an action panel
- **WHEN** the user confirms and the API refuses the request
- **THEN** the confirmation closes, the panel stays open with the plain-language error banner, and the case is unchanged

### Requirement: Result modal after a confirmed case action
After recommend, approve, decline, return, request documents, record acceptance, prepare booking, confirm booking, retry booking, retry decision or simulate upload succeeds, a result modal SHALL open with the outcome, the applicant's name, the application reference, the case's new stage as a human label, and a Done button. Done, Escape or a click outside SHALL close it, and closing it SHALL send nothing. Focus SHALL move into it while open and, on close, to the case page heading.

#### Scenario: Done closes the result modal
- **GIVEN** a result modal is open
- **WHEN** the user presses Done or Escape
- **THEN** the modal closes, the case page shows the new stage, focus is on the case heading, and no request was sent

### Requirement: Result details for approval and booking
For an approval the result modal SHALL also show the approved amount in PHP and the tenor. For a booking it SHALL also show the loan account reference, the disbursement reference, the amount released in PHP and the number of schedule rows.

#### Scenario: Disbursement shows the result
- **GIVEN** a loan operations supervisor who did not prepare the booking has its confirmation open
- **WHEN** she confirms and the API books and disburses the loan
- **THEN** the confirmation closes and a result modal shows "Loan booked and disbursed", the applicant, the application reference, the stage "Booked and disbursed", the loan account reference, the disbursement reference, the amount released in PHP and the schedule rows, and no success toast shows

#### Scenario: Replayed booking says nothing new was created
- **GIVEN** a booking confirm is sent again with an Idempotency-Key the server already completed
- **WHEN** the API returns the stored result
- **THEN** the result modal shows "Already booked" and says nothing new was created

#### Scenario: Approve shows the result
- **GIVEN** Rina Aquino confirms an approval within her authority
- **WHEN** the API approves the case
- **THEN** the result modal shows "Loan approved", the applicant, the approved amount in PHP, the tenor and the case's new stage

#### Scenario: Failure has no result modal
- **GIVEN** the core banking simulator is in outage
- **WHEN** a supervisor confirms a booking
- **THEN** no result modal opens; the failure toast and the banner show instead
