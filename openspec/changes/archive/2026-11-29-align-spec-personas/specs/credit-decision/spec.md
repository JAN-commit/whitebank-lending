## MODIFIED Requirements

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
