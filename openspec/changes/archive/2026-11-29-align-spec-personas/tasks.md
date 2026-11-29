## 1. Specs

- [x] 1.1 `referral-approval`: the above-limit Scenario names Miguel Torres (PHP 150,000), as in `security.e2e-spec.ts`
- [x] 1.2 `credit-decision`: the screening-outage knockout Scenario names Ben Ocampo, as in `kyc-aml.e2e-spec.ts`
- [x] 1.3 `credit-decision`: the identity Scenario describes the applicant, not the unseeded Arnel Pascual

## 2. Check

- [x] 2.1 `openspec validate align-spec-personas --strict` passes
- [x] 2.2 Each changed Scenario still maps to its existing test (no test change needed): "Approver above limit, then
  escalation" to `security.e2e-spec.ts` "authority limits" (titled after `permission-aware-actions`); "Knockout still
  declines during a screening outage" and "Identity not verified refers" to the tests of the same names in
  `kyc-aml.e2e-spec.ts`
