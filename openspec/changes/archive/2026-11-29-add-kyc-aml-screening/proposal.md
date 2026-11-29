## Why

F1, F2 and the failure case: every decision depends on a KYC and AML check, which the Program Mechanics lists as a
simulated external service ("What's In and Out", engineering standard 9: own interface, outage or timeout toggle).
Today the sanctions result is a seeded flag on the applicant row. Andrei asked for real KYC and AML checks on 28 Nov 2026.
This lifts the build plan section 8 deferral "KYC/AML/fraud as live simulated services" for KYC and AML only (fraud
stays deferred) and replaces section 7 assumption 4. It adds no flow: the slice is still F1, F2 and the failure case.

Andrei's policy decisions (28 Nov 2026, recorded in build plan section 7): identity not verified is a referral trigger: the
screening result alone never declines (knockouts and a score below 600 still decline); while screening is unavailable the case waits in manual review and can only be retried,
so no loan is approved without a completed screening.

## What Changes

- `packages/contracts/src/ports.ts`: new port `KycAmlPort.screen(subject)` returning provider, reference,
  `identityVerified` and `sanctionsMatch`; token `KYC_AML`.
- `apps/api/src/simulators/`: fake `FakeKycAml`, simulator service `kyc_aml` (normal, outage, timeout); canned results
  from `KYC_PROFILES` in `packages/fixtures/src/`. An unknown subject returns identity not verified, no match.
- `packages/base/src/decision/`: the service screens before the decision and stores `kyc` and `kycError` in the inputs.
- `packages/decision/src/`: `KO_SANCTIONS` reads the screening; screening failure makes it `NOT_RUN`, other knockouts
  still decline, otherwise `PENDING_MANUAL_REVIEW` with `RF_KYC_UNAVAILABLE` (listed before `RF_BUREAU_UNAVAILABLE`
  when both fail); identity not verified refers with `RF_KYC_IDENTITY`. `ENGINE_VERSION` becomes `engine-1.1.0`.
  Rule set config is unchanged.
- `packages/base/src/catalog/` and the `Init` migration: drop `applicants.sanctions_match`. Every database must be
  recreated (`pnpm db:down -v`); that also drops stored decisions, so no `engine-1.0.0` record is left to replay.
  There is no deployed data (synthetic demo only).
- `packages/fixtures/src/`: new applicant Arnel Pascual (identity not verified).
- `packages/ui/src/` (reason labels, types), `apps/backoffice/app/` (case screen screening row from the decision),
  `apps/admin/app/` (toggle entry).

## Capabilities

- `credit-decision`: MODIFIED "Knockouts decline before the bureau is consulted", "Referral triggers" and "Decision record
  is complete and replayable"; ADDED "KYC and AML screening".

## Out of scope

PEP, adverse media, ongoing monitoring, fraud checks, Compliance escalation (F6 stays deferred). Existing default stays
an applicant flag (credit history, not KYC). No change to the referral review and approval workflow, booking or rate limits.
