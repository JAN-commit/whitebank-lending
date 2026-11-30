# rule-governance Specification

## Purpose

PRD F8: credit risk changes personal loan rule set parameters through a draft, a harness run on past cases and a
four-eyes publish, and controls the automation mode and kill switch. Cases already submitted keep their pinned version.

## Requirements

### Requirement: Draft a rule set
Only `CREDIT_RISK` SHALL create a draft from the active personal loan rule set with changed parameters and a change
note of 5 to 1000 characters. The draft SHALL get the next `PL-RS-<n>` version. Only its author SHALL edit or submit
it, and only while it is `DRAFT`. Every change SHALL be logged in the configuration change log with actor, role and
time.

#### Scenario: Celia drafts a change
- **GIVEN** Celia Ortiz (credit risk) and active rule set `PL-RS-2`
- **WHEN** she drafts a change setting the debt-to-income referral to 35% with a change note
- **THEN** a `DRAFT` `PL-RS-3` exists and `RULE_SET_DRAFTED` is in the change log

#### Scenario: Incoherent parameters
- **GIVEN** Celia Ortiz (credit risk) and active rule set `PL-RS-2`
- **WHEN** Celia drafts a referral of 55% with a cap of 50%
- **THEN** the API returns `400` with a field error on the referral parameter

#### Scenario: Someone else edits the draft
- **GIVEN** Celia's draft
- **WHEN** Leo Santiago (tenant admin) edits it
- **THEN** the API returns `403`

#### Scenario: Wrong role drafts
- **GIVEN** Paolo Tan, Rina Aquino, Marco Bautista or Diane Yu
- **WHEN** they create a draft
- **THEN** the API returns `403`

### Requirement: Rule set parameters are coherent
A draft's parameters SHALL be validated: decline-below score 300 to 900; approve-minimum above decline-below, at most
900 and at least 700; minimum age 18 to 30; maximum age 55 to 75 and above the minimum; debt-to-income cap 30% to 80%;
referral at least 20% and below the cap; income mismatch tolerance 5% to 50%; thin-file cap within product limits.

#### Scenario: Age range out of bounds
- **GIVEN** Celia Ortiz (credit risk) and active rule set `PL-RS-2`
- **WHEN** Celia drafts a maximum age of 90
- **THEN** the API returns `400` with a field error on the maximum age

### Requirement: Harness on past cases
`CREDIT_RISK`, `TENANT_ADMIN` and `COMPLIANCE` SHALL run the harness on a rule set version. It SHALL re-decide the
latest decision of each personal loan case from its stored inputs with the candidate version and return totals
before and after per outcome and one row per case, changed rows first. It MUST NOT change any
case or write any activity. Applicant names SHALL show as initials except to `COMPLIANCE`. A version that is not
`PL-RS-<n>` MUST get `400`; an unknown one `404`.

#### Scenario: Harness shows the effect
- **GIVEN** Celia's draft `PL-RS-3` and past decided cases
- **WHEN** she runs the harness
- **THEN** the result lists every past personal loan case with its outcome before and after, and no case status changed

#### Scenario: Harness by a loan officer
- **GIVEN** Celia's draft `PL-RS-3`
- **WHEN** Paolo Tan runs the harness
- **THEN** the API returns `403`

#### Scenario: Harness on an unknown or non-personal-loan version
- **GIVEN** Celia Ortiz signed in
- **WHEN** she runs the harness on `HL-RS-1` or on `PL-RS-99`
- **THEN** the API returns `400` for `HL-RS-1` (not a personal loan version) and `404` for `PL-RS-99`

### Requirement: Four-eyes publish
The author SHALL submit a draft for review (`IN_REVIEW`). `CREDIT_RISK` or `TENANT_ADMIN` other than the author SHALL
publish or reject it with a note of 3 to 1000 characters. Publishing SHALL make it active for new submissions; cases
already submitted keep their pinned version. The author approving MUST get `403 MAKER_CHECKER`; a stale base MUST get
`409 STALE_RULE_SET_BASE`; steps out of order MUST get `409 INVALID_STATE`.

#### Scenario: Leo publishes Celia's draft (F8)
- **GIVEN** Celia submitted `PL-RS-3`
- **WHEN** Leo Santiago approves it
- **THEN** `PL-RS-3` is `PUBLISHED`, a new submission pins `PL-RS-3`, and a case submitted before keeps `PL-RS-2`

#### Scenario: Author approves her own draft
- **GIVEN** Celia submitted `PL-RS-3`
- **WHEN** Celia approves her own submitted draft
- **THEN** the API returns `403 MAKER_CHECKER`

#### Scenario: Review before submit
- **GIVEN** Celia's `PL-RS-3` still in `DRAFT`
- **WHEN** Leo approves a `DRAFT` that was not submitted
- **THEN** the API returns `409 INVALID_STATE`

#### Scenario: Stale base
- **GIVEN** Celia's `PL-RS-3` and `PL-RS-4` both based on `PL-RS-2` and in review, and Leo published `PL-RS-3`
- **WHEN** Leo approves `PL-RS-4`
- **THEN** the API returns `409 STALE_RULE_SET_BASE` and `PL-RS-3` stays active

#### Scenario: Review note too short
- **GIVEN** Celia submitted `PL-RS-3`
- **WHEN** Leo rejects it with the note "no"
- **THEN** the API returns `400` with a field error on the note

### Requirement: Automation mode and kill switch
`CREDIT_RISK` and `TENANT_ADMIN` SHALL set the personal loan automation mode (`LIVE`, `SHADOW`, `OFF`) and the kill
switch with a reason of 5 to 500 characters; each change SHALL be logged and apply to the next decision. The decision
record SHALL store the routing applied.

#### Scenario: Kill switch on
- **GIVEN** Leo turns the kill switch on with a reason
- **WHEN** Maria Santos' clean application is submitted
- **THEN** the case is `REFERRED` with the reason "Kill switch on" naming the engine's recommendation, and replay still matches

#### Scenario: Knockouts still decline in shadow mode
- **GIVEN** automation mode `SHADOW`
- **WHEN** Ramon Cruz's application is submitted
- **THEN** the case is `DECLINED` with `KO_SANCTIONS`

#### Scenario: Compliance cannot switch automation
- **GIVEN** automation mode `LIVE` and Diane Yu (compliance) signed in
- **WHEN** Diane Yu sets the automation mode
- **THEN** the API returns `403`

#### Scenario: Reason too short or unknown mode
- **GIVEN** Leo Santiago (tenant admin) signed in
- **WHEN** he sets the mode `AUTO`, or turns the kill switch on with the reason "x"
- **THEN** the API returns `400` and nothing changes

### Requirement: Decisioning screen
The back office SHALL give `CREDIT_RISK`, `TENANT_ADMIN` and `COMPLIANCE` a Decisioning screen with the rule set
versions, the draft form (credit risk only), the harness result, the automation and kill switch card (banner when the
kill switch is on) and the change log. `COMPLIANCE` SHALL see it read-only.

#### Scenario: Compliance sees a read-only screen
- **GIVEN** Diane Yu on the Decisioning screen
- **WHEN** it renders
- **THEN** there is no draft form, submit, review or automation control

#### Scenario: Draft form error
- **GIVEN** Celia on the Decisioning screen
- **WHEN** she submits a draft with a maximum age of 90
- **THEN** the field shows the API's error and no draft is created
