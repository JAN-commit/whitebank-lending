

## Purpose

Read-only management reports for PRD LND-RPT-001 to 005: origination funnel, turnaround and SLA, decision mix,
portfolio quality and collections performance, for the six PRD 4.1 report roles. Metrics without data are returned as
not available with the reason. 
## ADDED Requirements
### Requirement: Report access by role
The system SHALL serve every report under `GET /reports/*` only to `LOAN_OFFICER`, `APPROVER`, `COLLECTIONS`,
`CREDIT_RISK`, `COMPLIANCE` and `TENANT_ADMIN` (PRD 4.1). Other roles, including `LOAN_OPS` and `LOAN_OPS_SUPERVISOR`,
MUST get `403`. A request without a valid token MUST get `401`. Reports are read-only: no report endpoint SHALL change
data or write a case activity row.

#### Scenario: Allowed role reads a report
- **GIVEN** a signed-in `CREDIT_RISK` user
- **WHEN** they call `GET /reports/funnel`
- **THEN** the API returns `200` with the funnel report

#### Scenario: Branch officer is refused
- **GIVEN** a signed-in `BRANCH_OFFICER` user
- **WHEN** they call any `GET /reports/*` endpoint
- **THEN** the API returns `403`

#### Scenario: Loan ops is refused
- **GIVEN** a signed-in `LOAN_OPS` user
- **WHEN** they call `GET /reports/decisions`
- **THEN** the API returns `403`

#### Scenario: Loan ops supervisor is refused
- **GIVEN** a signed-in `LOAN_OPS_SUPERVISOR` user
- **WHEN** they call `GET /reports/funnel`
- **THEN** the API returns `403`, and the back office sidebar shows them no Reports group

#### Scenario: No token
- **GIVEN** no signed-in user
- **WHEN** a request to `GET /reports/portfolio` has no bearer token
- **THEN** the API returns `401`

### Requirement: Rates from integer counts
Every rate in a report SHALL be computed from integer counts or integer centavos and returned as tenths of a percent
(integer, `607` = 60.7%), rounded half up. A rate whose denominator is zero MUST be `null`, never `0` or a division
error. Money MUST be integer centavos. Every report SHALL include `asOf`, the server time it was computed.

#### Scenario: Rounding
- **GIVEN** a rate computed from the integer counts 2 and 3
- **WHEN** a rate is 2 of 3
- **THEN** it is returned as `667`

#### Scenario: Empty denominator
- **GIVEN** no decided applications
- **WHEN** the decision mix is computed
- **THEN** the straight-through processing rate is `null`

### Requirement: Origination funnel (LND-RPT-001)
`GET /reports/funnel` SHALL return, per channel and product and as a total, the count of applications started (any
application), submitted, approved, declined and booked (a loan
account exists), plus the submit-to-booked conversion rate.

#### Scenario: Counts by channel and product
- **GIVEN** one branch personal loan that was submitted, approved and booked, and one email-intake draft never submitted
- **WHEN** the funnel is read
- **THEN** the branch personal loan row shows started 1, submitted 1, approved 1, booked 1
- **AND** the email-intake row shows started 1, submitted 0
- **AND** the total shows started 2, submitted 1, booked 1

### Requirement: Stage turnaround and SLA (LND-RPT-002)
`GET /reports/turnaround` SHALL compute, from case activity history, how long each case stayed in each status before
it moved on (a completed stage). For each status it SHALL return completed stages and average hours (one decimal), and
for statuses with an SLA target, the target hours and the share completed within target.

#### Scenario: One referred stage
- **GIVEN** a case that entered `REFERRED` at 09:00 and that a loan officer recommended at 12:00 the same day
- **WHEN** turnaround is read
- **THEN** status `REFERRED` shows 1 completed stage, average 3.0 hours, target 8, within target `1000`

#### Scenario: Stage past its SLA
- **GIVEN** a case that stayed 10 hours in `REFERRED` (target 8)
- **WHEN** turnaround is read
- **THEN** that stage counts as completed but not within target

### Requirement: Turnaround by team and person (LND-RPT-002)
`GET /reports/turnaround` SHALL break the same stage figures down by team (the role of the person who moved the case
on) and by person, and SHALL return the count of open cases now past their SLA, by status.

#### Scenario: Credited to the person who moved the case on
- **GIVEN** a case that entered `REFERRED` at 09:00 and that loan officer Paolo Tan recommended at 12:00
- **WHEN** turnaround is read
- **THEN** the stage is counted under team `LOAN_OFFICER` and under Paolo Tan

#### Scenario: Open case past its SLA
- **GIVEN** an open case that entered `REFERRED` 9 hours ago (target 8)
- **WHEN** turnaround is read
- **THEN** open cases past SLA shows `REFERRED` with 1

### Requirement: Decision routing mix (LND-RPT-003)
`GET /reports/decisions` SHALL count each application once, by its latest decision, by where the case was routed: auto-approve, auto-decline, referred by the rules, sent to an officer by the automation setting
(kill switch, SHADOW or OFF), pending manual review. No routing means LIVE. Each route SHALL have its share of decided.

#### Scenario: Latest decision wins
- **GIVEN** an application first decided `PENDING_MANUAL_REVIEW` during a bureau outage, then `APPROVE` on retry with automation LIVE
- **WHEN** the decision mix is read
- **THEN** it counts once, as auto-approve, with share `1000`

#### Scenario: Kill switch is not straight-through
- **GIVEN** the kill switch is on and the engine outcome is `APPROVE`, so the case is routed `REFERRED`
- **WHEN** the decision mix is read
- **THEN** it is not counted as auto-approve; it counts as referred, sent to an officer by the automation setting

#### Scenario: Record without routing
- **GIVEN** a decision record with `routing` null and outcome `APPROVE`
- **WHEN** the decision mix is read
- **THEN** it counts as auto-approve

### Requirement: Reasons, overrides and rates (LND-RPT-003)
`GET /reports/decisions` SHALL return the count of each decision reason code on the latest decisions, the count of
applications whose active recommendation is an override and of each override reason code, the straight-through rate
(auto-approved over decided) and the override rate (overrides over active recommendations). Auto-approved loan
performance (PRD 7.5) SHALL be returned as not available with its reason.

#### Scenario: Override counted with its reason
- **GIVEN** a referred case where the officer counter-offered with reason code `OVR_INCOME_VERIFIED`
- **WHEN** the decision mix is read
- **THEN** overridden is 1 and override reason `OVR_INCOME_VERIFIED` shows 1

### Requirement: One delinquency definition
A feed account SHALL count as delinquent when it is not `WRITTEN_OFF` and is past due (bucket 1-30 or later), whether
its status is `DELINQUENT` or `RESTRUCTURED`. A restructured loan back at 0 days past due (bucket `Current`) MUST NOT
count. Portfolio quality and collections performance MUST use this same definition, so their delinquent counts agree.

#### Scenario: Restructured loan now current
- **GIVEN** feed accounts: one `DELINQUENT` in 1-30, one `RESTRUCTURED` in `Current`, one `WRITTEN_OFF` in 90+, one `RESTRUCTURED` in 90+
- **WHEN** portfolio quality and collections performance are read
- **THEN** the portfolio total shows 2 accounts and collections shows 2 delinquent accounts

### Requirement: Portfolio quality (LND-RPT-004)
`GET /reports/portfolio` SHALL return booked loans (`bookedCount`, `bookedPrincipalCentavos`), the latest feed date
(`feedAsOf`, null before any run), and for delinquent feed accounts the count and `outstandingCentavos` per bucket
(1-30, 31-60, 61-90, 90+), a total row equal to their sum, and the 90+ balance (`dpd90OutstandingCentavos`).

#### Scenario: Buckets from the feed
- **GIVEN** feed accounts: one `DELINQUENT` in 1-30 with PHP 10,000 outstanding, one `RESTRUCTURED` in 31-60 with PHP 20,000, one `DELINQUENT` in 90+ with PHP 50,000, one `WRITTEN_OFF` in 90+ with PHP 70,000, and one `RESTRUCTURED` in `Current` with PHP 74,210
- **WHEN** portfolio quality is read
- **THEN** bucket 1-30 shows 1 account and `1000000`, 31-60 shows 1 and `2000000`, 61-90 shows 0 and `0`, 90+ shows 1 and `5000000`
- **AND** the total shows 3 accounts and `8000000`, and `dpd90OutstandingCentavos` is `5000000`

### Requirement: Portfolio metrics without data (LND-RPT-004)
Vintage curves, roll rates and NPL ratio MUST be returned as not available, each with a plain reason, never as a
made-up number.

#### Scenario: Metric without data
- **GIVEN** no data source for vintage, roll rates or NPL
- **WHEN** portfolio quality is read
- **THEN** `rollRates` has `available: false` and a reason that names the missing monthly delinquency history

### Requirement: Collections performance (LND-RPT-005)
`GET /reports/collections` SHALL return delinquent accounts in the feed (as defined above), the contact rate (accounts with at least one
staff call where the borrower was reached, over delinquent accounts), promises to pay recorded,
`writtenOffCentavos` (approved write-offs), `recoveredCentavos` and the recovery rate (recovered over approved write-offs). Promise-kept rate and cure
rate MUST be returned as not available with the reason (no payment data from core).

#### Scenario: Contact rate
- **GIVEN** 4 delinquent accounts and a collector reached the borrower on 1 of them
- **WHEN** collections performance is read
- **THEN** the contact rate is `250`

#### Scenario: Recovery rate
- **GIVEN** an approved write-off of PHP 100,000 and a recovery of PHP 25,000
- **WHEN** collections performance is read
- **THEN** `writtenOffCentavos` is `10000000`, `recoveredCentavos` is `2500000` and the recovery rate is `250`

### Requirement: Reports screens content
Report screens MUST use fixed plain-language labels per code (no raw status, role or reason code, and never one case's
message for a group of cases), MUST show the reason of a not-available metric, and MUST show a clear message on an API
error. The API returns reason codes with counts only; an override without a code is returned as `NONE`.

#### Scenario: Override without a reason code
- **GIVEN** an override recommendation stored without a reason code
- **WHEN** the decision mix is read
- **THEN** the API returns override reason `NONE` and the screen labels it "No reason code"

#### Scenario: Reasons grouped by code
- **GIVEN** two declined cases with `DC_LOW_SCORE`, messages "Score 520 ..." and "Score 563 ..."
- **WHEN** the decision mix is read
- **THEN** the API returns `DC_LOW_SCORE` with count 2 and the screen labels it "Score below the minimum"

### Requirement: Reports navigation and sign-in
The back office SHALL show a Reports group (Origination funnel, Turnaround and SLA, Decision mix, Portfolio quality,
Collections performance) to the six allowed roles only. `CREDIT_RISK` and `TENANT_ADMIN` SHALL sign in to the
back office and land on Home like every role, with no case work screens in their sidebar.

#### Scenario: Credit risk signs in
- **GIVEN** the back office login
- **WHEN** Celia Ortiz (credit risk) signs in
- **THEN** she lands on Home and the sidebar shows the Reports group and Decisioning, with no case work screens and no "Simulated services" link

#### Scenario: Branch officer has no Reports link
- **GIVEN** the seeded branch officer Grace Lim
- **WHEN** Grace Lim (branch officer) signs in to the back office
- **THEN** the sidebar has no Reports group, and opening `/reports/funnel` directly shows the not-allowed message from the API

