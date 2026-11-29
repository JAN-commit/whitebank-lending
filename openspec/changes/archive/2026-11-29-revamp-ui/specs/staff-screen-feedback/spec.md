# Spec Delta

## Purpose

How staff screens confirm irreversible actions and report what happened: confirm dialogs with a summary, toasts for outcomes, and loading, empty and error states, with human labels and formatted money.

## ADDED Requirements

### Requirement: Confirm dialog with a summary before an irreversible action
Recommend, approve, decline, return, request documents, record acceptance, prepare booking, confirm booking and retry booking SHALL each open a confirm dialog before any request is sent. The dialog SHALL name the applicant, the amount in PHP and what will happen, and cancelling MUST send nothing.

#### Scenario: Approve shows the summary
- **GIVEN** Rina Aquino on a case recommended at PHP 300,000 for 24 months
- **WHEN** she presses approve
- **THEN** a dialog shows the applicant's name, "PHP 300,000.00", 24 months and that the case will be approved, and no request has been sent

#### Scenario: Cancel sends nothing
- **GIVEN** the approve dialog is open
- **WHEN** the user presses cancel or Escape
- **THEN** the dialog closes, no request is sent and the case is unchanged

#### Scenario: Decline needs a note
- **GIVEN** the decline dialog is open
- **WHEN** the approver confirms with a note shorter than 5 characters
- **THEN** no request is sent and the note field shows its message

### Requirement: Dialogs never stack
When an action's form is already open in a panel dialog, its confirmation SHALL replace the form inside that same dialog instead of opening a second dialog on top. While the confirmation shows, Escape and a click outside SHALL go back to the form, and nothing SHALL be sent until Confirm.

#### Scenario: Request documents from the panel
- **GIVEN** Paolo Tan has the Request documents panel open on APP-1022 with documents ticked
- **WHEN** he presses Request documents
- **THEN** the confirmation with the applicant, application and documents shows in the same dialog, the form is hidden, and no second dialog opens

#### Scenario: Escape goes back to the form
- **GIVEN** that confirmation is showing
- **WHEN** Paolo presses Escape
- **THEN** the form shows again with what he entered, focus is on its Request documents button, and nothing was sent

### Requirement: Toast for every action outcome
After a confirmed action, success SHALL show a toast naming the outcome. A failure SHALL show a toast with the plain-language title and keep the details in the dialog's or form's banner. Raw error codes MUST NOT appear.

#### Scenario: Booking succeeds
- **GIVEN** a supervisor confirms a booking
- **WHEN** the API books and disburses the loan
- **THEN** a toast says the loan was booked and disbursed with its core reference

#### Scenario: Booking fails while core banking is down
- **GIVEN** the core banking simulator is in outage
- **WHEN** a supervisor confirms a booking
- **THEN** a toast says "Booking failed", the banner explains it, and `BOOKING_FAILED` is not shown

### Requirement: Loading, empty and error states on lists and case detail
Every list and the case detail screen SHALL show a loading placeholder while data loads, a plain empty message when there is nothing to show, and an error message with a retry when loading fails.

#### Scenario: Empty queue
- **GIVEN** an approver with no cases waiting
- **WHEN** the approvals screen loads
- **THEN** it shows an empty message instead of an empty table

#### Scenario: API unreachable
- **GIVEN** the API is not running
- **WHEN** a list screen loads
- **THEN** it shows "Cannot reach the server" with a retry button

### Requirement: Human labels and PHP money
Every status SHALL show as a human label, never as its code, and every amount SHALL show as PHP with thousands separators and two decimals.

#### Scenario: Manual review status
- **GIVEN** a case in `PENDING_MANUAL_REVIEW`
- **WHEN** it appears in a list or its detail screen
- **THEN** its badge reads "Pending manual review" and `PENDING_MANUAL_REVIEW` is not shown

### Requirement: Keyboard and screen reader access
Every control SHALL be reachable and usable by keyboard with a visible focus ring, every field SHALL have a label, and a dialog SHALL keep focus inside it while open and return focus to the button that opened it.

#### Scenario: Dialog focus
- **GIVEN** a keyboard user presses approve
- **WHEN** the dialog opens and they press Tab repeatedly, then Escape
- **THEN** focus stays inside the dialog and returns to the approve button after it closes
