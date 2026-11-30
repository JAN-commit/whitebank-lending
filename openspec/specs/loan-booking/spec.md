# loan-booking Specification

## Purpose
Maker-checker booking of an accepted loan in simulated core banking, followed by one disbursement, with protection
against duplicates on retry, replay and concurrency. Source: `docs/build-plan.md` sections 2, 3, 5 and 6. Code:
`packages/base/src/booking/`.

## Requirements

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

### Requirement: Confirm checks run in a fixed order
The confirm endpoint SHALL check, in order: the `Idempotency-Key` header, the row lock, maker-checker, case visibility,
then idempotency replay, `ALREADY_BOOKED` and state. A refused caller MUST NOT receive a stored response, and nothing is
booked, disbursed or stored under the refused request's key.

#### Scenario: Refusal before replay
- **GIVEN** a booking Ella confirmed with key K after Marco prepared it
- **WHEN** Marco sends confirm with key K
- **THEN** the API returns `403 MAKER_CHECKER`, not the stored response

### Requirement: Loan operations prepares after the pre-booking checklist
The system SHALL let only `LOAN_OPS` prepare a booking on a `READY_FOR_BOOKING` case.
Preparation MUST pass every pre-booking check (consent on record, approval complete, approved terms within product
limits, borrower signed, no loan account yet; for a secured case also lien, insurance and conditions) or fail with
`409 PRE_BOOKING_CHECK_FAILED` listing the failed checks. On success it SHALL create one booking with key
`BK-<application ref>` and move the case to `BOOKING_PENDING_CHECK`.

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

### Requirement: Secured loans need lien, insurance and conditions before booking
For a secured case, `LOAN_OPS` SHALL record the lien registration (reference 3 to 100
characters), the fire and MRI insurance, and that the committee conditions are met (note 3 to 1000 characters), each
logged, on an `APPROVED` or `READY_FOR_BOOKING` case. Preparing the booking before all three MUST fail with
`409 PRE_BOOKING_CHECK_FAILED` listing `LIEN`, `INSURANCE` or `CONDITIONS`. A second lien MUST get `409 INVALID_STATE`.
Other roles MUST get `403`.

#### Scenario: Prepare before the lien
- **GIVEN** Carlo Mendoza's approved home loan with no lien, insurance or conditions recorded
- **WHEN** Marco Bautista prepares the booking
- **THEN** the API returns `409 PRE_BOOKING_CHECK_FAILED` with `LIEN`, `INSURANCE` and `CONDITIONS`

#### Scenario: Approver records a lien
- **GIVEN** Carlo Mendoza's `APPROVED` home loan
- **WHEN** Rina Aquino records a lien
- **THEN** the API returns `403`

#### Scenario: Conditions note of spaces
- **GIVEN** Carlo Mendoza's `APPROVED` home loan with lien and insurance recorded
- **WHEN** Marco marks the conditions met with a note of only spaces
- **THEN** the API returns `400`

#### Scenario: Second lien
- **GIVEN** Carlo's approved home loan with a lien already recorded
- **WHEN** Marco records another lien
- **THEN** the API returns `409 INVALID_STATE`

### Requirement: Amortizing schedule for secured loans
A secured loan SHALL be booked at its annual rate (integer basis points a year, 800 = 8.00%) on an amortizing schedule: the installment is the smallest
whole-centavo payment whose last installment is not larger than it, monthly interest uses the single money rounding
rule, and the last row takes the remaining balance, so the schedule reconciles exactly to principal plus interest. The loan
account SHALL store the annual rate only; the disbursement SHALL go to the developer account.

#### Scenario: Amortizing schedule figures
- **GIVEN** a loan of PHP 4,500,000 over 180 months at 800 basis points a year
- **WHEN** the schedule is built
- **THEN** it has 180 rows, the principal column totals PHP 4,500,000, the first row's interest is PHP 30,000, the installment is PHP 43,004.35, and the totals reconcile to principal plus interest

#### Scenario: Carlo's booking
- **GIVEN** Carlo's home loan approved by committee at PHP 4,400,000 over 180 months with lien, insurance and conditions recorded
- **WHEN** Ella Reyes confirms the booking
- **THEN** the loan account has the annual rate 800 and no monthly rate, the schedule has 180 rows reconciling to principal plus interest, and the disbursement goes to the developer account

#### Scenario: Confirm sent twice
- **GIVEN** Carlo's home loan booked by Ella Reyes with an idempotency key
- **WHEN** the same confirm with the same idempotency key is sent again
- **THEN** there is still one loan account and one disbursement
