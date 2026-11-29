## ADDED Requirements

### Requirement: Decision is logged in case activity
The system SHALL write a case activity row with actor `SYSTEM`, action `DECISION_<OUTCOME>`, the decision record id,
score, grade, rule set version and reasons, in the same transaction as the status change.

#### Scenario: Sanctions decline writes case activity
- **GIVEN** an applicant with a sanctions match (Ramon Cruz)
- **WHEN** the decision runs
- **THEN** case activity has one `DECISION_DECLINE` row by `SYSTEM` from `SUBMITTED` to `DECLINED`, with the decision
  record id, rule set version and the `KO_SANCTIONS` reason

## REMOVED Requirements

### Requirement: Decision writes case activity
**Reason**: It also required an AML escalation and a borrower decline notice (F6), which are out of the required slice
(scope decision, 28 Nov 2026). Replaced by "Decision is logged in case activity".
**Migration**: None. A sanctions decline is declined with `KO_SANCTIONS` and logged; no escalation is opened.

### Requirement: Verified income comes from the confirmed payslip scan
**Reason**: F3 (OCR payslip scan and income confirmation) is out of the required slice (scope decision, 28 Nov 2026).
**Migration**: The decision uses the applicant's verified income on record, or the declared income if there is none.
