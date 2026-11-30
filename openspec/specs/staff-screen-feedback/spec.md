# staff-screen-feedback Specification

## Purpose

How staff screens confirm irreversible actions and report what happened: confirm dialogs with a summary, a result modal or toast for outcomes, and loading, empty and error states, with human labels and formatted money.

## Requirements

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

### Requirement: Clear outcome after every action
After a confirmed case action succeeds, the result modal SHALL report it and no success toast SHALL show. A failure SHALL show a toast with the plain-language title and keep the details in the dialog's or form's banner. Success on a screen that is not a case action (saving a draft, submitting an application, switching a simulator) SHALL show a toast naming the outcome. Raw error codes MUST NOT appear.

#### Scenario: Booking succeeds
- **GIVEN** a loan operations user who did not prepare the booking confirms it
- **WHEN** the API books and disburses the loan
- **THEN** the result modal says the loan was booked and disbursed with its core reference, and no success toast shows

#### Scenario: Booking fails while core banking is down
- **GIVEN** the core banking simulator is in outage
- **WHEN** a loan operations user who did not prepare the booking confirms it
- **THEN** a toast says "Booking failed", the banner explains it, and `BOOKING_FAILED` is not shown

### Requirement: Loading, empty and error states on lists and case detail
Every list and the case detail screen SHALL show a loading placeholder while data loads, a plain empty message when there is nothing to show, and an error message with a retry when loading fails.

#### Scenario: Empty queue
- **GIVEN** an approver with no cases waiting
- **WHEN** the approvals screen loads
- **THEN** it shows an empty message instead of an empty table

#### Scenario: API unreachable
- **GIVEN** the back office opened while the API was up, and the API has since stopped
- **WHEN** a list screen loads
- **THEN** it shows "Cannot reach the server" with a retry button

### Requirement: Human labels and PHP money
Every status SHALL show as a human label, never as its code, and every amount SHALL show as PHP with thousands separators and two decimals.

#### Scenario: Manual review status
- **GIVEN** a case in `PENDING_MANUAL_REVIEW`
- **WHEN** it appears in a list or its detail screen
- **THEN** its badge reads "Pending manual review" and `PENDING_MANUAL_REVIEW` is not shown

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

### Requirement: Result modal after a confirmed case action
After recommend, approve, decline, return, request documents, record acceptance, prepare booking, confirm booking, retry booking, retry decision or simulate upload succeeds, a result modal SHALL open with the outcome, the applicant's name, the application reference, the case's new stage as a human label, and a Done button. Done, Escape or a click outside SHALL close it, and closing it SHALL send nothing. Focus SHALL move into it while open and, on close, to the case page heading.

#### Scenario: Done closes the result modal
- **GIVEN** a result modal is open
- **WHEN** the user presses Done or Escape
- **THEN** the modal closes, the case page shows the new stage, focus is on the case heading, and no request was sent

### Requirement: Result details for approval and booking
For an approval the result modal SHALL also show the approved amount in PHP and the tenor. For a booking it SHALL also show the loan account reference, the disbursement reference, the amount released in PHP and the number of schedule rows.

#### Scenario: Disbursement shows the result
- **GIVEN** a loan operations user who did not prepare the booking has its confirmation open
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
- **WHEN** a loan operations user who did not prepare the booking confirms it
- **THEN** no result modal opens; the failure toast and the banner show instead

### Requirement: Wait for the server when the back office opens
Before showing any back office screen except the root address, including sign-in, the back office SHALL check once that the API answers. Until it does, the app SHALL show only "Please wait, connecting to the server..." and check again every few seconds. After about 90 seconds with no answer it SHALL show "Cannot reach the server" with a retry button that starts the wait again. The check MUST send no session token.

#### Scenario: API waking up
- **GIVEN** the API is asleep and takes 60 seconds to answer
- **WHEN** a user opens the back office sign-in screen
- **THEN** "Please wait, connecting to the server..." shows, no sign-in form shows, and the sign-in form appears once the API answers, with no reload by the user

#### Scenario: API already up
- **GIVEN** the API answers at once
- **WHEN** a signed-in user opens a back office screen
- **THEN** the screen shows without a "Please wait" message

#### Scenario: API never answers
- **GIVEN** the API is not running
- **WHEN** a user opens the back office and 90 seconds pass
- **THEN** "Please wait" is replaced by "Cannot reach the server" with a retry button, and no raw error code shows

#### Scenario: Retry after giving up
- **GIVEN** "Cannot reach the server" shows after the wait and the API has since started
- **WHEN** the user presses retry
- **THEN** "Please wait, connecting to the server..." shows again and the requested screen appears once the API answers

#### Scenario: API answers with an error
- **GIVEN** the API is running but its health check fails because the database is down
- **WHEN** a user opens the back office
- **THEN** it keeps showing "Please wait, connecting to the server..." for up to 90 seconds and does not show any screen

#### Scenario: Signed-out user on a protected screen
- **GIVEN** no one is signed in and the API is waking up
- **WHEN** a user opens the Work queues address directly
- **THEN** "Please wait, connecting to the server..." shows first, and once the API answers the user is sent to sign in as before, with no case data shown

#### Scenario: Landing page while the API sleeps
- **GIVEN** a visitor who is not signed in and the API is asleep
- **WHEN** they open the back office root address and then press Sign in
- **THEN** the landing page shows at once with no "Please wait" message, and after Sign in "Please wait, connecting to the server..." shows until the API answers, then the sign-in form

### Requirement: Confirmation replaces the action panel while open
When an action's form is open in a panel dialog, its confirmation SHALL open as a separate modal, and while it is open the panel and its backdrop SHALL be hidden and take no clicks, so the two dialogs never overlap. The panel SHALL stay mounted, so what was entered is kept. Cancel or Escape SHALL close only the confirmation, show the panel again and send nothing. A confirmed request that succeeds SHALL close both dialogs; a refused one SHALL close only the confirmation and show the panel again.

#### Scenario: Request documents opens a confirmation in place of the panel
- **GIVEN** Paolo Tan has the Request documents panel open on APP-1022 with documents ticked
- **WHEN** he presses Request documents
- **THEN** a dialog with the applicant, application and documents opens, the panel is hidden behind it, and no request has been sent

#### Scenario: Escape closes only the confirmation
- **GIVEN** that confirmation is open
- **WHEN** Paolo presses Escape
- **THEN** the confirmation closes, the panel shows again with what he entered, focus is on its Request documents button, and nothing was sent

#### Scenario: Approve opens a confirmation in place of the decision panel
- **GIVEN** Rina Aquino has the decision panel open on a case recommended within her authority
- **WHEN** she presses Approve
- **THEN** a confirmation with the applicant's name, the amount in PHP and the tenor opens, the decision panel is hidden behind it, and no request has been sent

#### Scenario: Confirmed action closes both
- **GIVEN** the approve confirmation is open in place of the decision panel
- **WHEN** Rina confirms and the API accepts it
- **THEN** both dialogs close and the result modal shows

#### Scenario: Refused action keeps the panel
- **GIVEN** a confirmation is open in place of an action panel
- **WHEN** the user confirms and the API refuses the request
- **THEN** the confirmation closes, the panel shows again with the plain-language error banner, and the case is unchanged
