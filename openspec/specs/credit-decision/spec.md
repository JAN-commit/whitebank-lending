# credit-decision Specification

## Purpose
Automated, reproducible credit decision for a submitted personal loan application. The engine is a pure function of
stored inputs and a versioned rule set; the service gathers inputs, stores a decision record and moves the case.
Source: `docs/build-plan.md` section 4. Code: `packages/decision/src/` (engine) and `packages/base/src/decision/` (service).

## Requirements

### Requirement: Decision runs on submitted cases only
The system SHALL run a credit decision only for an application in `SUBMITTED` or `PENDING_MANUAL_REVIEW` status, and
only a `LOAN_OFFICER` MAY trigger a retry through `POST /applications/:id/retry-decision`.

#### Scenario: Retry from the wrong state
- **GIVEN** an application in `APPROVED` status
- **WHEN** a loan officer calls retry-decision
- **THEN** the API returns `409 INVALID_STATE` and no decision record is created

#### Scenario: Wrong role retries a decision
- **GIVEN** an application in `PENDING_MANUAL_REVIEW`
- **WHEN** an approver or loan ops user calls retry-decision
- **THEN** the API returns `403` and the case is unchanged

### Requirement: Knockouts decline before the bureau is consulted
The system SHALL decline with a reason code for each failed knockout: age outside 21-65 on the application date
(`KO_AGE`), sanctions or watchlist match from the KYC and AML screening (`KO_SANCTIONS`), existing default
(`KO_DEFAULT`), and debt-to-income including the new installment above 50% (`KO_DTI`). Knockouts MUST apply even when
the credit bureau is unavailable.

#### Scenario: Sanctions match during a bureau outage
- **GIVEN** an applicant whose screening returns a sanctions match and the bureau simulator in `outage` mode
- **WHEN** the application is submitted
- **THEN** status is `DECLINED` with reason `KO_SANCTIONS`, not `PENDING_MANUAL_REVIEW`

#### Scenario: Several knockouts at once
- **GIVEN** an applicant aged 67 with debt-to-income of 55%
- **WHEN** the decision runs
- **THEN** the outcome is `DECLINE` with both `KO_AGE` and `KO_DTI`, and no score is computed

### Requirement: Bureau outage goes to manual review, never decline
The system SHALL route a case with no knockout to `PENDING_MANUAL_REVIEW` with reason `RF_BUREAU_UNAVAILABLE` when the
bureau call fails or times out. A later retry MUST create a new decision record with the next sequence number.

#### Scenario: Outage then retry
- **GIVEN** the bureau simulator in `outage` mode
- **WHEN** a clean application is submitted
- **THEN** status is `PENDING_MANUAL_REVIEW` and decision record 1 stores the outage marker as an input
- **WHEN** the bureau is restored and a loan officer retries the decision
- **THEN** decision record 2 exists with a normal outcome and record 1 is unchanged

### Requirement: Score and grade
The system SHALL compute an integer scorecard score and grade (A >= 740, B 700-739, C below 700) and SHALL decline a
score below 600 with `DC_LOW_SCORE`.

#### Scenario: Low score
- **GIVEN** an applicant with no knockout whose score is below 600
- **WHEN** the decision runs
- **THEN** the outcome is `DECLINE` with `DC_LOW_SCORE`

### Requirement: Referral triggers
The system SHALL refer the case when any trigger fires: score 600-699 (`RF_GREY_SCORE`), thin file or no bureau hit
(`RF_THIN_FILE`), amount above the product auto-approve limit (`RF_ABOVE_AUTO_LIMIT`), debt-to-income above 40%
(`RF_DTI`), declared vs verified income gap above 15% (`RF_INCOME_MISMATCH`), or identity not verified by the KYC
screening (`RF_KYC_IDENTITY`). Triggers apply only after knockouts and the low-score decline, which win.

#### Scenario: Thin-file referral (F2)
- **GIVEN** Joel Reyes, PHP 200,000 over 36 months, thin bureau file
- **WHEN** the application is submitted
- **THEN** status is `REFERRED` with `RF_THIN_FILE` and the suggestion is a counter-offer of PHP 100,000 over 36 months

#### Scenario: Identity not verified with a score below 600
- **GIVEN** an applicant whose identity is not verified and whose score is below 600
- **WHEN** the decision runs
- **THEN** the outcome is `DECLINE` with `DC_LOW_SCORE` only

### Requirement: Automatic approval
The system SHALL approve automatically when the score is at least 700 and no trigger fires, freezing the requested
amount, tenor and the grade's monthly rate on the application.

#### Scenario: Auto-approve (F1)
- **GIVEN** Maria Santos, PHP 150,000 over 24 months, full bureau file, no triggers
- **WHEN** the application is submitted
- **THEN** status is `APPROVED`, grade A, rate 120 bp monthly, and no reasons are stored

### Requirement: Suggestion for referred cases
The system SHALL suggest, for a referred case, the requested amount capped at PHP 100,000 for a thin file and stepped
down until debt-to-income is at most 40%, rounded down to PHP 1,000. If the amount falls below the product minimum the
suggestion SHALL be `DECLINE`.

#### Scenario: Debt-to-income cap
- **GIVEN** a referred case whose requested amount gives debt-to-income above 40%
- **WHEN** the decision runs
- **THEN** the suggestion is a `COUNTER_OFFER` at the largest whole PHP 1,000 amount that keeps debt-to-income at or below 40%

### Requirement: Decision record is complete and replayable
The system SHALL store, per decision, the full input snapshot (applicant attributes, application terms, product limits,
KYC and AML screening result or failure marker, bureau response or outage marker, as-of date), rule set version,
engine version, rule results, score, grade, outcome, reasons and suggestion. The rule set version pinned on the
application at submit SHALL be used. `GET /decisions/:id/replay` SHALL re-run the engine on the stored inputs with the
stored rule set version and report whether the result matches.

#### Scenario: Replay matches
- **GIVEN** a stored decision record
- **WHEN** a user who can view the case calls replay
- **THEN** `matches` is `true`

#### Scenario: Replay detects tampering
- **GIVEN** a decision record whose stored result was altered in the database
- **WHEN** replay is called
- **THEN** `matches` is `false`

#### Scenario: Replay outside the user's queue
- **GIVEN** a case that has not been recommended
- **WHEN** an approver calls replay on its decision
- **THEN** the API returns `403`

### Requirement: Decision is logged in case activity
The system SHALL write a case activity row with actor `SYSTEM`, action `DECISION_<OUTCOME>`, the decision record id,
score, grade, rule set version and reasons, in the same transaction as the status change.

#### Scenario: Sanctions decline writes case activity
- **GIVEN** an applicant with a sanctions match (Ramon Cruz)
- **WHEN** the decision runs
- **THEN** case activity has one `DECISION_DECLINE` row by `SYSTEM` from `SUBMITTED` to `DECLINED`, with the decision
  record id, rule set version and the `KO_SANCTIONS` reason

### Requirement: KYC and AML screening
The system SHALL screen every applicant through the simulated KYC and AML service when a decision runs, and SHALL store
the result or the failure in the decision inputs. The service SHALL have `normal`, `outage` and `timeout` modes. A
failed screening MUST NOT decline a case on its own: the sanctions rule is `NOT_RUN`, other knockouts still apply, and
otherwise the case goes to `PENDING_MANUAL_REVIEW` with `RF_KYC_UNAVAILABLE`, where it can only be retried. An identity
that is not verified is a referral trigger (`RF_KYC_IDENTITY`), never a decline on its own.

#### Scenario: Sanctions match from screening declines
- **GIVEN** Ramon Cruz, whose screening returns a sanctions match
- **WHEN** the application is submitted
- **THEN** status is `DECLINED` with `KO_SANCTIONS`, and the decision inputs hold the screening provider and reference

#### Scenario: Screening outage goes to manual review, then retry decides
- **GIVEN** the `kyc_aml` simulator in `outage` mode and Maria Santos' clean application
- **WHEN** the application is submitted
- **THEN** status is `PENDING_MANUAL_REVIEW` with `RF_KYC_UNAVAILABLE`, and the sanctions rule is `NOT_RUN`
- **WHEN** the service is restored and a loan officer retries the decision
- **THEN** decision record 2 approves the case and record 1 is unchanged

#### Scenario: Screening timeout behaves like an outage
- **GIVEN** the `kyc_aml` simulator in `timeout` mode
- **WHEN** Maria Santos' application is submitted
- **THEN** status is `PENDING_MANUAL_REVIEW` with `RF_KYC_UNAVAILABLE`

#### Scenario: Knockout still declines during a screening outage
- **GIVEN** the `kyc_aml` simulator in `outage` mode and Ben Ocampo, aged outside 21-65
- **WHEN** the application is submitted
- **THEN** status is `DECLINED` with `KO_AGE`

#### Scenario: Screening and bureau both unavailable
- **GIVEN** the `kyc_aml` and `credit_bureau` simulators both in `outage` mode
- **WHEN** Maria Santos' application is submitted
- **THEN** status is `PENDING_MANUAL_REVIEW` with reasons `RF_KYC_UNAVAILABLE` then `RF_BUREAU_UNAVAILABLE`

#### Scenario: Identity not verified refers
- **GIVEN** an applicant whose screening returns identity not verified and no sanctions match
- **WHEN** the application is submitted
- **THEN** status is `REFERRED` with `RF_KYC_IDENTITY` among the reasons

#### Scenario: Applicant unknown to the screening service
- **GIVEN** an applicant the screening service has no record of
- **WHEN** the decision runs
- **THEN** the screening returns identity not verified and no sanctions match, and the case is referred with `RF_KYC_IDENTITY`
