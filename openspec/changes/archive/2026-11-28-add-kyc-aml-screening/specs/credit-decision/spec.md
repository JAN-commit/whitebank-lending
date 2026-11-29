## MODIFIED Requirements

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

## ADDED Requirements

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
- **GIVEN** the `kyc_aml` simulator in `outage` mode and Teodoro Bautista, aged outside 21-65
- **WHEN** the application is submitted
- **THEN** status is `DECLINED` with `KO_AGE`

#### Scenario: Screening and bureau both unavailable
- **GIVEN** the `kyc_aml` and `credit_bureau` simulators both in `outage` mode
- **WHEN** Maria Santos' application is submitted
- **THEN** status is `PENDING_MANUAL_REVIEW` with reasons `RF_KYC_UNAVAILABLE` then `RF_BUREAU_UNAVAILABLE`

#### Scenario: Identity not verified refers
- **GIVEN** Arnel Pascual, whose screening returns identity not verified and no sanctions match
- **WHEN** the application is submitted
- **THEN** status is `REFERRED` with `RF_KYC_IDENTITY` among the reasons

#### Scenario: Applicant unknown to the screening service
- **GIVEN** an applicant the screening service has no record of
- **WHEN** the decision runs
- **THEN** the screening returns identity not verified and no sanctions match, and the case is referred with `RF_KYC_IDENTITY`
