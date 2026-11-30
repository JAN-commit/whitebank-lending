# compliance-escalation Specification

## Purpose

PRD F6: a sanctions match declines the case, opens an AML escalation that only Compliance works, and the borrower gets
a plain decline notice. Compliance reads cases and the case audit log but cannot change a case.

## Requirements

### Requirement: Sanctions decline opens one AML escalation
When a decision declines with `KO_SANCTIONS`, the system SHALL open one AML escalation for the case with status `OPEN`
and log `AML_ESCALATED` by `SYSTEM`, in the same transaction as the decline. A case SHALL have at most one escalation.
A decline for any other reason MUST NOT open an escalation.

#### Scenario: Sanctions match escalates (F6)
- **GIVEN** Ramon Cruz, whose KYC and AML screening returns a sanctions match
- **WHEN** his application is submitted
- **THEN** the case is `DECLINED` with `KO_SANCTIONS`, one `OPEN` escalation exists for it, and `AML_ESCALATED` is logged by `SYSTEM`

#### Scenario: Age decline does not escalate
- **GIVEN** Ben Ocampo, aged outside 21 to 65, with no sanctions match
- **WHEN** his application is submitted
- **THEN** the case is `DECLINED` with `KO_AGE` and no escalation exists

### Requirement: Plain decline notice to the borrower
On every decline the system SHALL log `BORROWER_NOTIFIED` with a simulated notice. The notice MUST NOT mention
sanctions, watchlists, scores or reason codes. An age decline SHALL state the age range of the rule set used (21 to 65 in `PL-RS-2`); a decline only for
debt-to-income SHALL suggest a smaller amount or a longer term.

#### Scenario: Sanctions decline notice hides the reason
- **GIVEN** Ramon Cruz's declined case
- **WHEN** the case history is read
- **THEN** it has one `BORROWER_NOTIFIED` row whose message contains none of "sanction", "watchlist", "score" or `KO_`

#### Scenario: Age decline notice states the range
- **GIVEN** Ben Ocampo's declined case
- **WHEN** the case history is read
- **THEN** the `BORROWER_NOTIFIED` message mentions the 21 to 65 age range

### Requirement: Compliance reviews and exports an escalation
Only `COMPLIANCE` SHALL list escalations (open first, then newest) and mark one reviewed and exported with a note of 3
to 1000 characters. Export SHALL go through the simulated AML service, set status `EXPORTED` with the reviewer, time,
note and an export reference derived from the escalation, and log `AML_REVIEWED_EXPORTED`.

#### Scenario: Diane exports an escalation
- **GIVEN** Ramon Cruz's `OPEN` escalation
- **WHEN** Diane Yu (Compliance) marks it reviewed with the note "Reviewed, true match"
- **THEN** status is `EXPORTED` with an `AML-SIM-` reference, and `AML_REVIEWED_EXPORTED` is logged by Diane

#### Scenario: Export twice
- **GIVEN** an `EXPORTED` escalation
- **WHEN** Diane exports it again
- **THEN** the API returns `409 INVALID_STATE`

#### Scenario: Note too short
- **GIVEN** Ramon Cruz's `OPEN` escalation
- **WHEN** Diane exports with the note "ok"
- **THEN** the API returns `400` with a field error on `note`

#### Scenario: Other roles cannot see escalations
- **GIVEN** Paolo Tan (loan officer), Rina Aquino (approver) or Marco Bautista (loan ops)
- **WHEN** they list escalations or export one
- **THEN** the API returns `403`

### Requirement: AML export fails safely
If the AML service is in outage or timeout, export SHALL return `503 EXTERNAL_SERVICE_UNAVAILABLE` and the escalation
SHALL stay `OPEN`; a retry SHALL succeed with the same export reference.

#### Scenario: AML service outage then retry
- **GIVEN** the AML simulator in `outage` mode
- **WHEN** Diane exports the escalation
- **THEN** the API returns `503`, the escalation stays `OPEN`
- **WHEN** the simulator is back to `normal` and Diane retries
- **THEN** status is `EXPORTED`

### Requirement: Compliance is read-only on cases and reads the audit log
`COMPLIANCE` SHALL read the case list, case detail and the audit log (the latest 300 case activity rows with case
reference and applicant name). Every case-changing action by `COMPLIANCE` MUST return `403`. Only `COMPLIANCE` SHALL
read the audit log.

#### Scenario: Compliance reads a case
- **GIVEN** Diane Yu signed in
- **WHEN** she opens Ramon Cruz's case
- **THEN** the API returns `200` with the case

#### Scenario: Compliance cannot act on a case
- **GIVEN** Diane Yu signed in
- **WHEN** she creates an application or posts a recommendation
- **THEN** the API returns `403`

#### Scenario: Audit log for Compliance only
- **GIVEN** case activity rows from the seeded cases
- **WHEN** Diane reads the audit log
- **THEN** it returns the latest case activity rows, newest first
- **WHEN** Rina Aquino reads it
- **THEN** the API returns `403`

### Requirement: Compliance screens
The back office SHALL give `COMPLIANCE` an AML escalations screen (with "Mark reviewed and export" and a required note)
and an audit log screen with a filter by person, action, reference or name. Other roles SHALL NOT see these links.

#### Scenario: Compliance sidebar
- **GIVEN** Diane Yu signed in
- **WHEN** the sidebar renders
- **THEN** it has "AML escalations" and "Audit log", and no new application, approval or booking link

#### Scenario: Export from the screen with an empty note
- **GIVEN** Diane on the AML escalations screen
- **WHEN** she presses "Mark reviewed and export" with an empty note
- **THEN** the form shows a field error and no request is sent
