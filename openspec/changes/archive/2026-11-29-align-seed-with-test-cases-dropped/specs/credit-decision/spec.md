## MODIFIED Requirements

### Requirement: Knockouts decline before the bureau is consulted
The system SHALL decline with a reason code for each failed knockout: age outside 21-65 on the application date
(`KO_AGE`), sanctions or watchlist match from the KYC and AML screening (`KO_SANCTIONS`), existing default
(`KO_DEFAULT`), and debt-to-income above the rule set's cap (`KO_DTI`: 50% in PL-RS-1/2, 40% in PL-RS-3). Knockouts
MUST apply when the bureau is unavailable. On a sanctions match the bureau MUST NOT be called.

#### Scenario: Sanctions match during a bureau outage
- **GIVEN** an applicant whose screening returns a sanctions match and the bureau simulator in `outage` mode
- **WHEN** the application is submitted
- **THEN** status is `DECLINED` with reason `KO_SANCTIONS`, not `PENDING_MANUAL_REVIEW`

#### Scenario: Sanctions match skips the bureau
- **GIVEN** Ramon Dizon, whose screening returns a sanctions match, and the bureau simulator in `normal` mode
- **WHEN** the application is submitted
- **THEN** status is `DECLINED` with `KO_SANCTIONS`, the decision inputs hold no bureau report, and no score is stored

#### Scenario: Several knockouts at once
- **GIVEN** an applicant aged 67 with debt-to-income of 55%
- **WHEN** the decision runs
- **THEN** the outcome is `DECLINE` with both `KO_AGE` and `KO_DTI`, and no score is computed

### Requirement: Score and grade
The system SHALL produce an integer score and grade (A >= 740, B 700-739, C below 700) and SHALL decline a score below
600 with `DC_LOW_SCORE`. Under PL-RS-1 and PL-RS-2 the score comes from the points scorecard. Under PL-RS-3 the score
is the one on the credit bureau report, stored in the decision inputs; a bureau report with no hit has no score, so no
grade band applies and the case is referred with `RF_THIN_FILE`.

#### Scenario: Low score
- **GIVEN** an applicant with no knockout whose score is below 600
- **WHEN** the decision runs
- **THEN** the outcome is `DECLINE` with `DC_LOW_SCORE`

#### Scenario: Bureau score is used (F1)
- **GIVEN** Maria Santos, whose bureau report has score 742 and 6 trade lines, PHP 150,000 over 24 months
- **WHEN** the decision runs under PL-RS-3
- **THEN** the outcome is `APPROVE` with score 742, grade A, debt-to-income 16.15%, and the inputs hold the bureau score

#### Scenario: Low bureau score declines (RUL-02)
- **GIVEN** Lito Garcia, whose bureau score is 580
- **WHEN** the application is submitted
- **THEN** status is `DECLINED` with `DC_LOW_SCORE`

#### Scenario: No bureau hit refers
- **GIVEN** a clean applicant whose bureau report has no hit and no score
- **WHEN** the decision runs under PL-RS-3
- **THEN** the outcome is `REFER` with `RF_THIN_FILE`, and score and grade are empty

### Requirement: Decision is logged in case activity
The system SHALL write a case activity row with actor `SYSTEM`, action `DECISION_<OUTCOME>`, the decision record id,
score, grade, rule set version and reasons, in the same transaction as the status change.

#### Scenario: Sanctions decline writes case activity
- **GIVEN** an applicant with a sanctions match (Ramon Dizon)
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
- **GIVEN** Ramon Dizon, whose screening returns a sanctions match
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
- **GIVEN** a clean applicant whose screening returns identity not verified and no sanctions match
- **WHEN** the application is submitted
- **THEN** status is `REFERRED` with `RF_KYC_IDENTITY` among the reasons

#### Scenario: Applicant unknown to the screening service
- **GIVEN** an applicant the screening service has no record of
- **WHEN** the decision runs
- **THEN** the screening returns identity not verified and no sanctions match, and the case is referred with `RF_KYC_IDENTITY`

## ADDED Requirements

### Requirement: Debt-to-income under PL-RS-3
Under PL-RS-3 the system SHALL compute debt-to-income as (obligations + stress installment) / income, the stress
installment being the regular add-on installment at 1.8% a month (principal and interest per month each floored to the
centavo). The knockout SHALL fail only when (obligations + installment) x 100 > 40 x income, in exact centavos. The
shown value SHALL be rounded half-up to two decimals. PL-RS-1/2 decisions MUST replay unchanged.

#### Scenario: Debt-to-income above 40% declines (RUL-05)
- **GIVEN** Nico Villareal, income PHP 60,000, obligations PHP 10,800, PHP 250,000 over 24 months
- **WHEN** the decision runs under PL-RS-3
- **THEN** the outcome is `DECLINE` with `KO_DTI` and debt-to-income shown as 42.86%

#### Scenario: Debt-to-income exactly 40% passes (RUL-06)
- **GIVEN** Grace Uy, income PHP 50,000, obligations PHP 5,083.34, PHP 250,000 over 24 months
- **WHEN** the decision runs under PL-RS-3
- **THEN** `KO_DTI` passes with 40.00%, and with a bureau score of 720 the outcome is `APPROVE`, grade B

#### Scenario: One centavo over 40% declines
- **GIVEN** the Grace Uy inputs with obligations PHP 5,083.35
- **WHEN** the decision runs under PL-RS-3
- **THEN** the outcome is `DECLINE` with `KO_DTI`, although the shown value still rounds to 40.00%

#### Scenario: Debt-to-income display rounds half-up (RUL-07)
- **GIVEN** Rafael Gomez, income PHP 150,000, obligations PHP 20,000, PHP 350,000 over 24 months (27.2555...%)
- **WHEN** the decision runs under PL-RS-3
- **THEN** debt-to-income is shown as 27.26%

#### Scenario: Older rule sets replay unchanged
- **GIVEN** a decision stored under PL-RS-2
- **WHEN** it is replayed after this change
- **THEN** `matches` is `true`
