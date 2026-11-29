# loan-booking Specification

## Purpose
Maker-checker booking of an accepted loan in simulated core banking, followed by one disbursement, with protection
against duplicates on retry, replay and concurrency. Source: `docs/build-plan.md` sections 2, 3, 5 and 6. Code:
`packages/base/src/booking/`.

## Requirements

### Requirement: Maker prepares after the pre-booking checklist
The system SHALL let only `LOAN_OPS` and `LOAN_OPS_SUPERVISOR` prepare a booking on a `READY_FOR_BOOKING` case.
Preparation MUST pass every pre-booking check (consent on record, approval complete, approved terms within product
limits, borrower signed, no loan account yet) or fail with `409 PRE_BOOKING_CHECK_FAILED` listing the failed checks. On
success it SHALL create one booking with key `BK-<application ref>` and move the case to `BOOKING_PENDING_CHECK`.

#### Scenario: Prepare a ready case
- **GIVEN** a case in `READY_FOR_BOOKING` with all checks passing
- **WHEN** Marco (loan ops) prepares the booking
- **THEN** status is `BOOKING_PENDING_CHECK` and `BOOKING_PREPARED` is logged with the booking key and approved terms

#### Scenario: Supervisor prepares
- **GIVEN** a case in `READY_FOR_BOOKING` with all checks passing
- **WHEN** Ella (loan ops supervisor) prepares the booking
- **THEN** status is `BOOKING_PENDING_CHECK`

#### Scenario: Wrong role prepares
- **GIVEN** a case in `READY_FOR_BOOKING`
- **WHEN** an approver prepares the booking
- **THEN** the API returns `403`

### Requirement: Checker is a different user
The system MUST refuse confirmation with `403 MAKER_CHECKER` when the checker prepared the booking, whether the checker
is `LOAN_OPS` or `LOAN_OPS_SUPERVISOR`. This check runs before the supervisor check. The database SHALL also reject a
booking whose checker equals its preparer.

#### Scenario: Maker confirms own booking (F1)
- **GIVEN** a booking prepared by Marco
- **WHEN** Marco confirms it
- **THEN** the API returns `403 MAKER_CHECKER` and nothing is booked

#### Scenario: Supervisor confirms own booking
- **GIVEN** a booking prepared by Ella (loan ops supervisor)
- **WHEN** Ella confirms it
- **THEN** the API returns `403 MAKER_CHECKER` and nothing is booked

### Requirement: Confirm books and disburses with the approved terms
The system SHALL, on confirmation by a `LOAN_OPS_SUPERVISOR` who did not prepare the booking, create the loan in core
banking with the approved amount, tenor and rate (not the requested ones), accept the schedule only if it reconciles
exactly to principal and interest, store the loan account and schedule rows, then disburse the principal once, moving
the case through `BOOKED` to `DISBURSED`.

#### Scenario: Happy path (F1)
- **GIVEN** Maria's booking prepared by Marco, PHP 150,000 over 24 months at 120 bp
- **WHEN** Ella (loan ops supervisor) confirms
- **THEN** one loan account, 24 schedule rows summing to principal plus PHP 43,200.00 interest, and one disbursement exist, and status is `DISBURSED`

#### Scenario: Counter-offer terms are booked (F2)
- **GIVEN** Joel's case approved at PHP 120,000 over 36 months after requesting PHP 200,000
- **WHEN** the booking is confirmed
- **THEN** the loan account principal is PHP 120,000 and tenor is 36

### Requirement: Confirm is idempotent
The system SHALL require an `Idempotency-Key` header of 8-128 characters on confirm. For an authorized checker, a repeat
with the same key SHALL return the stored response with `replayed: true`, a key used for a different request MUST return
`422 IDEMPOTENCY_KEY_REUSED`, and a new key on a `DISBURSED` case MUST return `409 ALREADY_BOOKED`. Concurrent confirms
SHALL be serialized by a row lock. There MUST never be more than one booking, loan account or disbursement per
application.

#### Scenario: Missing key
- **GIVEN** a booking pending check
- **WHEN** the checker confirms without an `Idempotency-Key`
- **THEN** the API returns `400 VALIDATION_FAILED`

#### Scenario: Same key twice
- **GIVEN** a booking Ella confirmed with key K
- **WHEN** Ella sends confirm again with key K
- **THEN** the response equals the first one with `replayed: true` and there is still one loan account and one disbursement

#### Scenario: Non-supervisor reuses the key
- **GIVEN** a booking prepared by Marco and confirmed by Ella with key K
- **WHEN** Marco sends confirm with key K
- **THEN** the API returns `403 MAKER_CHECKER` and no stored response is returned

#### Scenario: Two concurrent confirms
- **GIVEN** a booking pending check
- **WHEN** two confirms with different keys arrive at the same time
- **THEN** one succeeds, the other returns `409 ALREADY_BOOKED`, and there is one loan account and one disbursement

### Requirement: Safe retry after an external failure
The system SHALL, when core banking fails or times out before a loan account is stored, mark the booking `FAILED`, move
the case to `BOOKING_FAILED` and return `502 BOOKING_FAILED` with `retryable: true`. A retry MUST reuse the same booking
key so core returns the existing loan instead of creating a second one. When disbursement fails after a successful
booking, the case SHALL stay `BOOKED` and a retry SHALL attempt only the payout.

#### Scenario: Core timeout then retry
- **GIVEN** core banking in `timeout` mode (loan created in core, response lost)
- **WHEN** the checker confirms
- **THEN** status is `BOOKING_FAILED` and no loan account exists locally
- **WHEN** core is set to `normal` and the checker retries
- **THEN** the existing core loan is recovered (`recoveredExistingCoreLoan: true`), one loan account exists and the case reaches `DISBURSED`

#### Scenario: Disbursement failure after booking
- **GIVEN** core banking normal and disbursement in `timeout` or `outage` mode
- **WHEN** the checker confirms
- **THEN** status is `BOOKED`, one loan account exists, no disbursement exists and `DISBURSEMENT_FAILED` is logged
- **WHEN** disbursement is restored and the checker retries
- **THEN** status is `DISBURSED` with one disbursement

### Requirement: Booking writes case activity
The system SHALL log `BOOKING_PREPARED`, `LOAN_BOOKED`, `LOAN_DISBURSED`, `BOOKING_FAILED` and `DISBURSEMENT_FAILED`
with the acting user, in the same transaction as the change. A confirm refused because the checker is not a supervisor
SHALL log `BOOKING_CONFIRM_REFUSED`, which is committed even though the request fails.

#### Scenario: Full history
- **GIVEN** a case booked and disbursed
- **WHEN** the case history is read
- **THEN** it lists preparation, booking and disbursement, each with actor and time

#### Scenario: Refusal is recorded
- **GIVEN** Marco's confirm was refused with `CHECKER_NOT_SUPERVISOR`
- **WHEN** the case history is read
- **THEN** it lists `BOOKING_CONFIRM_REFUSED` with Marco as actor and no status change

### Requirement: Only a loan operations supervisor confirms
The system SHALL let only `LOAN_OPS_SUPERVISOR` confirm a booking or retry a failed one (PRD 4.1). A `LOAN_OPS` user who
did not prepare the booking MUST get `403 CHECKER_NOT_SUPERVISOR` as RFC 9457 problem details, and the system SHALL
write a `BOOKING_CONFIRM_REFUSED` case activity row that survives the refusal. When loan ops cannot view the case, a
non-supervisor MUST get `404` and no row is written. Other roles keep getting `403 FORBIDDEN_ROLE` from the role guard.

#### Scenario: Loan ops confirms a booking someone else prepared
- **GIVEN** a booking prepared by Ella (loan ops supervisor)
- **WHEN** Marco (loan ops) confirms it with an `Idempotency-Key`
- **THEN** the API returns `403 CHECKER_NOT_SUPERVISOR` as problem details
- **AND** no loan account or disbursement exists, the status is still `BOOKING_PENDING_CHECK`
- **AND** the case history has `BOOKING_CONFIRM_REFUSED` by Marco

#### Scenario: Loan ops retries a failed booking
- **GIVEN** a case in `BOOKING_FAILED` whose booking Ella prepared
- **WHEN** Marco retries the confirm
- **THEN** the API returns `403 CHECKER_NOT_SUPERVISOR` and the status is still `BOOKING_FAILED`

#### Scenario: Loan ops on a case it cannot view
- **GIVEN** a case that is not yet approved
- **WHEN** Marco calls confirm on it
- **THEN** the API returns `404` and no case activity row is written

#### Scenario: Other role confirms
- **GIVEN** a booking pending check
- **WHEN** a loan officer confirms it
- **THEN** the API returns `403 FORBIDDEN_ROLE`

### Requirement: Confirm checks run in a fixed order
The confirm endpoint SHALL check, in order: the `Idempotency-Key` header, the row lock, maker-checker, the supervisor
rule, then idempotency replay, `ALREADY_BOOKED` and state. A refused caller MUST NOT receive a stored response, and
nothing is booked, disbursed or stored under the refused request's key.

#### Scenario: Refusal before replay
- **GIVEN** a booking Ella confirmed with key K after Marco prepared it
- **WHEN** Marco sends confirm with key K
- **THEN** the API returns `403 MAKER_CHECKER`, not the stored response

### Requirement: Back office shows why loan ops cannot confirm
The back office SHALL NOT render the confirm and retry actions for non-supervisors, and SHALL show the text "Only a loan
operations supervisor can confirm a booking" in their place, with no raw codes. This is cosmetic; the API stays the check.

#### Scenario: Back office disables the action for loan ops
- **GIVEN** Marco signed in to the back office on a case in `BOOKING_PENDING_CHECK` or `BOOKING_FAILED`
- **WHEN** he opens the case
- **THEN** no confirm or retry button is in the page and the reason "Only a loan operations supervisor can confirm a booking" is shown, with no raw codes
