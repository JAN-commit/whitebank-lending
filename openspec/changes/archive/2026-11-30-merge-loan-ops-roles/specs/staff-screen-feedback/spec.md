## MODIFIED Requirements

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
