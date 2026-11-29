## 1. Interfaces and types first

- [x] 1.1 `KycAmlPort`, `KycAmlResult`, `KYC_AML` token and service label in `packages/contracts/src/ports.ts`
- [x] 1.2 `DecisionInputs`: drop `applicant.sanctionsMatch`, add `kyc` and `kycError` (`packages/decision/src/types.ts`)
- [x] 1.3 UI types and reason labels for `RF_KYC_UNAVAILABLE` and `RF_KYC_IDENTITY` (`packages/ui/src/`)

## 2. Backend

- [x] 2.1 Engine (`packages/decision/src/engine.ts`): sanctions from screening, `NOT_RUN` when unavailable, manual review reasons in order, identity refer; `ENGINE_VERSION` `engine-1.1.0`
- [x] 2.2 Fixtures: `KYC_PROFILES`; applicant Arnel Pascual; drop `sanctionsMatch` from seed applicants
- [x] 2.3 Fake `FakeKycAml` (unknown subject: identity not verified), simulator service `kyc_aml`, bound in `SimulatorsModule`
- [x] 2.4 Decision service (`packages/base/src/decision/decision.service.ts`) screens before the transaction and stores `kyc` and `kycError`
- [x] 2.5 Applicant entity and `Init` migration: drop `sanctions_match`

## 3. Frontend

- [x] 3.1 Case screen KYC / AML row from the latest decision inputs (`apps/backoffice/app/cases/[id]/page.tsx`); admin toggle entry (`apps/admin/app/simulators/page.tsx`)

## 4. Tests (one per Scenario)

- [x] 4.1 e2e "Sanctions match from screening declines"
- [x] 4.2 e2e "Screening outage goes to manual review, then retry decides"
- [x] 4.3 e2e "Screening timeout behaves like an outage"
- [x] 4.4 e2e "Knockout still declines during a screening outage"
- [x] 4.5 e2e "Screening and bureau both unavailable"
- [x] 4.6 e2e "Identity not verified refers"
- [x] 4.7 Unit (fake) "Applicant unknown to the screening service", plus engine unit test for the refer
- [x] 4.8 e2e "Sanctions match during a bureau outage" re-run on the screening path; engine unit test "Several knockouts at once" (KO_AGE and KO_DTI together)
- [x] 4.9 Re-run "Replay matches" and "Replay detects tampering" (`flows.e2e-spec.ts`, tamper path moved to the `kyc` input) ; add the missing test for "Replay outside the user's queue" (no test covers it today) in `flows.e2e-spec.ts`
- [x] 4.10 Engine unit tests "Identity not verified with a score below 600" and "Thin-file referral (F2)" unchanged

## 5. Close

- [x] 5.1 `pnpm turbo lint test build --force` passes
- [x] 5.2 Build plan section 3 (`sanctions_flag`, simulator services), 4 (trigger list), 7 (assumption 4 and the two policy decisions), 8 (deferral) and 10; README simulated services; design notes; CHANGELOG; AI evidence log
