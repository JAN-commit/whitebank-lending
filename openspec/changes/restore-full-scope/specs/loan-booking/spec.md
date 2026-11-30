## MODIFIED Requirements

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

## ADDED Requirements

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
