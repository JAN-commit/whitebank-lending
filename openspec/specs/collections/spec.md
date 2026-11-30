# collections Specification

## Purpose

PRD F7: collectors work delinquent loans from a simulated daily feed (queue by days past due, calls within fair
collection rules, promises to pay) and recommend restructuring or write-off, which an approver decides within their
authority limit; restructures and write-offs are booked once in simulated core servicing.

## Requirements

### Requirement: Daily delinquency feed
`COLLECTIONS` SHALL load the simulated daily delinquency feed. Each loan SHALL be placed in a bucket by days past due
(1-30, 31-60, 61-90, 90+); 0 is Current. Loading again the same day SHALL update figures and create no duplicates. If
the feed is in outage or timeout the API SHALL return `503` and create nothing.

#### Scenario: Load the feed
- **GIVEN** Jun Ramos (collections)
- **WHEN** he loads the feed
- **THEN** LN-2025-0387 is in 31-60 with PHP 74,210 outstanding and LN-2024-0874 is in 90+

#### Scenario: Load twice
- **GIVEN** Jun Ramos (collections) and no feed loaded today
- **WHEN** Jun loads the feed twice on the same day
- **THEN** each loan has one collection account

#### Scenario: Feed outage
- **GIVEN** the delinquency feed simulator in `outage` mode
- **WHEN** Jun loads the feed
- **THEN** the API returns `503` and no account is created

### Requirement: Calls and promises within fair collection rules
`COLLECTIONS` SHALL log calls and promises to pay, each with an activity row. A call MUST be refused with
`422 CONTACT_RULE_BLOCKED` outside 08:00 to 20:00 Manila time, on Sundays, or after 3 staff calls to the account that
day; the refused attempt SHALL still be logged. A promise MUST be for at least 1 centavo and at most the outstanding
balance, dated today to 30 days ahead; a new promise replaces the open one. A promise whose date has passed SHALL show
as broken.

#### Scenario: Call and promise
- **GIVEN** the feed is loaded, LN-2025-0387 has no open promise, and the demo clock is a Monday at 10:00
- **WHEN** Jun logs a call "Spoke to borrower" and a promise of PHP 5,000 for next week on LN-2025-0387
- **THEN** both are logged and the queue shows the promise

#### Scenario: Call on Sunday
- **GIVEN** the demo clock set to a Sunday
- **WHEN** Jun logs a call
- **THEN** the API returns `422 CONTACT_RULE_BLOCKED` and `CALL_BLOCKED` is logged

#### Scenario: Promise out of range
- **GIVEN** the feed is loaded and LN-2025-0387 has PHP 74,210 outstanding
- **WHEN** Jun records a promise dated yesterday, 31 days ahead, or above the outstanding balance
- **THEN** the API returns `400`

### Requirement: Restructuring within authority
A restructure SHALL go `REQUESTED` (borrower request, simulated) then `PROPOSED` by `COLLECTIONS` (tenor 3 to 36
months, payment holiday 0 to 3 months) then decided by an `APPROVER` other than the proposer. Approval MUST be refused
with `403 AUTHORITY_LIMIT_EXCEEDED` when the outstanding balance is above the approver's limit, and logged. Steps out of
order MUST get `409 INVALID_STATE`; a reject needs a note of 5 to 1000 characters.

#### Scenario: Above authority, then approved
- **GIVEN** a proposed restructure on LN-2024-0791 with PHP 312,400 outstanding
- **WHEN** Miguel Torres (limit PHP 150,000) approves
- **THEN** the API returns `403 AUTHORITY_LIMIT_EXCEEDED`
- **WHEN** Rina Aquino approves
- **THEN** the restructure is `BOOKED` once and the account is `RESTRUCTURED` and Current

#### Scenario: Approve before a proposal
- **GIVEN** a restructure that is only `REQUESTED`
- **WHEN** Rina approves it
- **THEN** the API returns `409 INVALID_STATE`

#### Scenario: Proposal out of bounds
- **GIVEN** a `REQUESTED` restructure on LN-2025-0387
- **WHEN** Jun proposes 48 months, or a payment holiday of 4 months
- **THEN** the API returns `400` and the restructure stays `REQUESTED`

#### Scenario: Reject note too short
- **GIVEN** a `PROPOSED` restructure
- **WHEN** Rina rejects it with the note "no"
- **THEN** the API returns `400`

### Requirement: Restructure booked once in core servicing
On approval the restructure SHALL be booked once in simulated core servicing with an idempotency key; approving again
SHALL replay the same booking. A core timeout after booking SHALL be recovered by retry without a second booking.
Once an approval has sent the terms to core (timeout or outage), they SHALL NOT be rejected (`409 BOOKING_ALREADY_SENT`); only a retried
approval finishes them, so lending and core never disagree and a new request cannot book a second time.

#### Scenario: Approve sent twice
- **GIVEN** Rina approved the restructure on LN-2024-0791 and it is `BOOKED`
- **WHEN** Rina's approval is sent again
- **THEN** the response replays the same booking and core servicing has one record

#### Scenario: Core timeout then retry
- **GIVEN** core servicing in `timeout` mode
- **WHEN** Rina approves
- **THEN** the API returns `503`
- **WHEN** core servicing is `normal` and she retries
- **THEN** the restructure is `BOOKED` with the same core reference

#### Scenario: Reject after a booking attempt
- **GIVEN** Rina's approval of the terms on LN-2024-0791 timed out in core servicing
- **WHEN** Rina rejects the terms
- **THEN** the API returns `409 BOOKING_ALREADY_SENT` and the terms stay `PROPOSED`; her retried approval books them once

### Requirement: Write-off and recovery with maker-checker
`COLLECTIONS` SHALL recommend a write-off only at 91 days past due or more, with a justification of 10 to 2000
characters; otherwise `409 WRITE_OFF_NOT_ELIGIBLE`. Only an `APPROVER` SHALL approve, within
authority against the outstanding balance at approval, so the recommender (a collector) can never approve. After write-off `COLLECTIONS` SHALL record
recoveries with an idempotency key, at most the unrecovered balance. A recovery before write-off MUST be refused.

#### Scenario: Write-off approved
- **GIVEN** LN-2024-0874 at 128 days past due
- **WHEN** Jun recommends a write-off and Rina approves
- **THEN** the account is `WRITTEN_OFF` and a later recovery of PHP 5,000 is recorded once even when sent twice

#### Scenario: Not eligible
- **GIVEN** the feed is loaded
- **WHEN** Jun recommends a write-off on LN-2025-0387 (34 days past due)
- **THEN** the API returns `409 WRITE_OFF_NOT_ELIGIBLE`

#### Scenario: Justification too short
- **GIVEN** LN-2024-0874 at 128 days past due
- **WHEN** Jun recommends a write-off with the justification "bad debt"
- **THEN** the API returns `400`

#### Scenario: Recovery before write-off
- **GIVEN** LN-2024-0874 not yet written off
- **WHEN** Jun records a recovery
- **THEN** the API returns `409 INVALID_STATE`

#### Scenario: Recovery above the unrecovered balance
- **GIVEN** LN-2024-0874 written off at PHP 46,300 with PHP 5,000 recovered
- **WHEN** Jun records a recovery of PHP 50,000
- **THEN** the API returns `400` and nothing is recorded

#### Scenario: Collector approves a write-off
- **GIVEN** Jun recommended a write-off on LN-2024-0874
- **WHEN** Jun approves it
- **THEN** the API returns `403` and the write-off stays `RECOMMENDED`

#### Scenario: Write-off above authority
- **GIVEN** a recommended write-off on LN-2024-0918 (102 days past due, PHP 186,500 outstanding)
- **WHEN** Miguel Torres (limit PHP 150,000) approves it
- **THEN** the API returns `403 AUTHORITY_LIMIT_EXCEEDED`, `WRITE_OFF_APPROVAL_BLOCKED_AUTHORITY` is logged, and the write-off stays `RECOMMENDED`

### Requirement: Write-off booked once in core servicing
On approval the write-off SHALL be booked once in simulated core servicing with an idempotency key; approving again
SHALL replay the same booking. An outage SHALL return `503` and leave it `RECOMMENDED`; a timeout after booking SHALL be
recovered by retry without a second booking. Once an approval has sent the write-off to core (timeout or outage), it SHALL NOT be
rejected (`409 BOOKING_ALREADY_SENT`); only a retried approval finishes it.

#### Scenario: Write-off approve sent twice
- **GIVEN** Rina approved the write-off on LN-2024-0874 and it is `WRITTEN_OFF`
- **WHEN** the approval is sent again
- **THEN** the response replays the same booking and core servicing has one write-off record

#### Scenario: Core outage on write-off
- **GIVEN** core servicing in `outage` mode and a recommended write-off on LN-2024-0874
- **WHEN** Rina approves
- **THEN** the API returns `503`, `WRITE_OFF_BOOKING_FAILED` is logged, and the write-off stays `RECOMMENDED`

#### Scenario: Reject a write-off after a booking attempt
- **GIVEN** Rina's approval of the write-off on LN-2024-0874 timed out in core servicing
- **WHEN** Rina rejects the write-off
- **THEN** the API returns `409 BOOKING_ALREADY_SENT` and it stays `RECOMMENDED`; her retried approval books it once

### Requirement: Every collections step is logged
Each collections state change SHALL write a collections activity row with actor, time and details: `FEED_PLACED`,
`FEED_UPDATED`, `CALL_LOGGED`, `CALL_BLOCKED`, `PROMISE_RECORDED`, `RESTRUCTURE_REQUESTED`, `RESTRUCTURE_PROPOSED`,
`RESTRUCTURE_APPROVED`, `RESTRUCTURE_BOOKED`, `RESTRUCTURE_REJECTED`, `WRITE_OFF_RECOMMENDED`, `WRITE_OFF_APPROVED`,
`WRITE_OFF_BOOKED`, `WRITE_OFF_REJECTED`, `RECOVERY_RECORDED`, and the blocked or failed attempts.

#### Scenario: Restructure history
- **GIVEN** a restructure on LN-2024-0791 requested, proposed by Jun and approved by Rina
- **WHEN** the loan's activity history is read
- **THEN** it shows `RESTRUCTURE_REQUESTED`, `RESTRUCTURE_PROPOSED` by Jun, `RESTRUCTURE_APPROVED` by Rina and `RESTRUCTURE_BOOKED`, in order

### Requirement: Collections role boundaries
`COLLECTIONS` SHALL work collections only and see no applications. Approvers SHALL view and decide only. Loan
officers, branch officers and loan operations MUST get `403` on every collections endpoint.

#### Scenario: Loan officer on collections
- **GIVEN** Paolo Tan (loan officer) signed in
- **WHEN** Paolo Tan opens the collector queue
- **THEN** the API returns `403`

#### Scenario: Collector approves
- **GIVEN** a `PROPOSED` restructure proposed by Jun
- **WHEN** Jun approves a restructure
- **THEN** the API returns `403`

### Requirement: Collections demo clock
When demo controls are on (never in production), only `COLLECTIONS` SHALL set or clear a simulated time used by the
collections rules only (contact hours, Sundays, promise dates, days past due). Each set and clear SHALL be logged
with actor and time. With demo controls off the API MUST return `403 DEMO_CONTROL_DISABLED`. Other roles MUST get `403`.

#### Scenario: Jun sets a Sunday
- **GIVEN** demo controls on and Jun Ramos signed in
- **WHEN** he sets the demo clock to a Sunday at 10:00 and logs a call
- **THEN** the call is blocked, `DEMO_CLOCK_SET` is logged, and a personal loan submitted meanwhile uses the real time

#### Scenario: Demo controls off
- **GIVEN** demo controls off
- **WHEN** Jun sets the demo clock
- **THEN** the API returns `403 DEMO_CONTROL_DISABLED`

#### Scenario: Approver sets the clock
- **GIVEN** demo controls on and Rina Aquino signed in
- **WHEN** she sets the demo clock
- **THEN** the API returns `403`

### Requirement: Collections screens
The back office SHALL give `COLLECTIONS` an overview with buckets and "Load feed", a collector queue (last contact,
promise, broken flag, calls today), restructuring and write-off lists, and a loan screen with contact history, actions,
the fair collection rules and the demo clock, read with `GET /collections/clock` (read only, `COLLECTIONS` and `APPROVER`). Approvers SHALL see the
lists and loan screen with decide actions only.

#### Scenario: Blocked call on screen
- **GIVEN** Jun on a loan screen on a Sunday (demo clock)
- **WHEN** he logs a call
- **THEN** the screen shows the plain rule that blocked it, not a raw code
