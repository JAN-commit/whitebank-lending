## ADDED Requirements

### Requirement: Loan operations prepares after the pre-booking checklist
The system SHALL let only `LOAN_OPS` prepare a booking on a `READY_FOR_BOOKING` case.
Preparation MUST pass every pre-booking check (consent on record, approval complete, approved terms within product
limits, borrower signed, no loan account yet) or fail with `409 PRE_BOOKING_CHECK_FAILED` listing the failed checks. On
success it SHALL create one booking with key `BK-<application ref>` and move the case to `BOOKING_PENDING_CHECK`.

#### Scenario: Prepare a ready case
- **GIVEN** a case in `READY_FOR_BOOKING` with all checks passing
- **WHEN** Marco (loan ops) prepares the booking
- **THEN** status is `BOOKING_PENDING_CHECK` and `BOOKING_PREPARED` is logged with the booking key and approved terms

#### Scenario: Another loan ops user prepares
- **GIVEN** a case in `READY_FOR_BOOKING` with all checks passing
- **WHEN** Ella (loan ops) prepares the booking
- **THEN** status is `BOOKING_PENDING_CHECK`

#### Scenario: Wrong role prepares
- **GIVEN** a case in `READY_FOR_BOOKING`
- **WHEN** an approver prepares the booking
- **THEN** the API returns `403`

### Requirement: Checker is another loan operations user
The system SHALL let any `LOAN_OPS` user who did not prepare the booking confirm it or retry a failed one. It MUST
refuse with `403 MAKER_CHECKER` when the checker prepared the booking, and the database SHALL also reject a booking whose
checker equals its preparer. A loan ops user calling confirm on a case it cannot view MUST get `404` with no activity
row. Other roles get `403 FORBIDDEN_ROLE`.

#### Scenario: Maker confirms own booking (F1)
- **GIVEN** a booking prepared by Marco
- **WHEN** Marco confirms it
- **THEN** the API returns `403 MAKER_CHECKER` and nothing is booked

#### Scenario: Maker retries own failed booking
- **GIVEN** a case in `BOOKING_FAILED` whose booking Marco prepared
- **WHEN** Marco retries the confirm
- **THEN** the API returns `403 MAKER_CHECKER` and the status is still `BOOKING_FAILED`

#### Scenario: Any other loan ops user confirms
- **GIVEN** a booking prepared by Ella (loan ops)
- **WHEN** Marco (loan ops) confirms it with an `Idempotency-Key`
- **THEN** the case reaches `DISBURSED` with one loan account and one disbursement, and the booking records Ella as preparer and Marco as checker

#### Scenario: Loan ops on a case it cannot view
- **GIVEN** a case that is not yet approved
- **WHEN** Marco calls confirm on it
- **THEN** the API returns `404` and no case activity row is written

#### Scenario: Other role confirms
- **GIVEN** a booking pending check
- **WHEN** a loan officer confirms it
- **THEN** the API returns `403 FORBIDDEN_ROLE`

### Requirement: Confirm replays and never duplicates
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

#### Scenario: Maker reuses the key
- **GIVEN** a booking prepared by Marco and confirmed by Ella with key K
- **WHEN** Marco sends confirm with key K
- **THEN** the API returns `403 MAKER_CHECKER` and no stored response is returned

#### Scenario: Two concurrent confirms
- **GIVEN** a booking pending check
- **WHEN** two confirms with different keys arrive at the same time
- **THEN** one succeeds, the other returns `409 ALREADY_BOOKED`, and there is one loan account and one disbursement

### Requirement: Booking steps write case activity
The system SHALL log `BOOKING_PREPARED`, `LOAN_BOOKED`, `LOAN_DISBURSED`, `BOOKING_FAILED` and `DISBURSEMENT_FAILED`
with the acting user, in the same transaction as the change.

#### Scenario: Full history
- **GIVEN** a case booked and disbursed
- **WHEN** the case history is read
- **THEN** it lists preparation, booking and disbursement, each with actor and time

#### Scenario: History written under the old supervisor role
- **GIVEN** a case history row written before this change whose actor role is the old loan operations supervisor role
- **WHEN** the back office shows the case history
- **THEN** that row reads "Loan operations" and no raw role code is shown

## MODIFIED Requirements

### Requirement: Confirm books and disburses with the approved terms
The system SHALL, on confirmation by a `LOAN_OPS` user who did not prepare the booking, create the loan in core
banking with the approved amount, tenor and rate (not the requested ones), accept the schedule only if it reconciles
exactly to principal and interest, store the loan account and schedule rows, then disburse the principal once, moving
the case through `BOOKED` to `DISBURSED`.

#### Scenario: Happy path (F1)
- **GIVEN** Maria's booking prepared by Marco, PHP 150,000 over 24 months at 120 bp
- **WHEN** Ella (loan ops) confirms
- **THEN** one loan account, 24 schedule rows summing to principal plus PHP 43,200.00 interest, and one disbursement exist, and status is `DISBURSED`

#### Scenario: Counter-offer terms are booked (F2)
- **GIVEN** Joel's case approved at PHP 120,000 over 36 months after requesting PHP 200,000
- **WHEN** the booking is confirmed
- **THEN** the loan account principal is PHP 120,000 and tenor is 36

### Requirement: Confirm checks run in a fixed order
The confirm endpoint SHALL check, in order: the `Idempotency-Key` header, the row lock, maker-checker, case visibility,
then idempotency replay, `ALREADY_BOOKED` and state. A refused caller MUST NOT receive a stored response, and nothing is
booked, disbursed or stored under the refused request's key.

#### Scenario: Refusal before replay
- **GIVEN** a booking Ella confirmed with key K after Marco prepared it
- **WHEN** Marco sends confirm with key K
- **THEN** the API returns `403 MAKER_CHECKER`, not the stored response

## REMOVED Requirements

### Requirement: Maker prepares after the pre-booking checklist
**Reason**: Its scenarios named the removed supervisor role.
**Migration**: Replaced by "Loan operations prepares after the pre-booking checklist"; behavior for `LOAN_OPS` is unchanged.

### Requirement: Checker is a different user
**Reason**: The supervisor rule is gone, so the checker rule now covers who may confirm, the 404 and other roles.
**Migration**: Replaced by "Checker is another loan operations user"; `403 MAKER_CHECKER` and the database check are unchanged.

### Requirement: Confirm is idempotent
**Reason**: A scenario named the removed supervisor role.
**Migration**: Replaced by "Confirm replays and never duplicates" with the same rules.

### Requirement: Booking writes case activity
**Reason**: The supervisor refusal row is no longer written.
**Migration**: Replaced by "Booking steps write case activity"; old refusal rows stay in history as written.

### Requirement: Only a loan operations supervisor confirms
**Reason**: PRD 4.1 has one Loan operations role. Andrei decided on 30 Nov 2026 that any loan operations user who did not prepare the booking is the checker; the supervisor capacity is not modelled.
**Migration**: The checker rule now lives in "Checker is another loan operations user". `403 CHECKER_NOT_SUPERVISOR` and the `BOOKING_CONFIRM_REFUSED` row are no longer produced; the `404` for a case loan ops cannot view moved to "Checker is another loan operations user".

### Requirement: Back office shows why loan ops cannot confirm
**Reason**: Every loan operations user can confirm a booking someone else prepared, so there is no supervisor note to show.
**Migration**: The maker still sees no confirm or retry and the maker-checker note (permission-aware-actions).
