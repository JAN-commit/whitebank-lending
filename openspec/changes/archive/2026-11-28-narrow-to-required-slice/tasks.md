## 1. Interfaces and types first

- [x] 1.1 Five roles in `packages/shared/src/roles.ts` and its spec; role names in `packages/core/src/domain-error.ts`
- [x] 1.2 Contracts: keep the bureau, core banking (add-on only), disbursement, e-signature and statement analysis ports
- [x] 1.3 Engine types: drop income basis and secured/amortizing pricing inputs; remove `routing.ts` and `harness.ts`
- [x] 1.4 Shared UI types, role lists, labels and Zod schemas for five roles and the kept flows

## 2. Backend

- [x] 2.1 Remove modules `collections`, `compliance`, `governance`, `reports`, `collateral`, `intake` from `packages/base`
- [x] 2.2 Engine: remove the secured and declared-income triggers; update `engine.spec.ts`
- [x] 2.3 Money: remove the amortizing schedule and its tests; ADR-001 amendment for R3a
- [x] 2.4 Simulators: remove OCR, AML, appraisal, delinquency feed and core servicing fakes
- [x] 2.5 Decision service maps outcome to status; no AML escalation or decline notice
- [x] 2.6 One `Init` migration; seed with five roles, one product and thirteen applicants

## 3. Frontend

- [x] 3.1 Back office: remove AML, audit, collections, committee, intake, loans and reports screens and panels
- [x] 3.2 Application form without OCR scan, income confirmation or product switch
- [x] 3.3 Admin console: simulator toggles only, supervisor at sign-in

## 4. Tests (one per Scenario)

- [x] 4.1 e2e `apps/api/test/flows.e2e-spec.ts`: Scenario "Sanctions decline writes case activity"
- [x] 4.2 Remove the tests of the removed flows; keep F1, F2, failure case, security, booking, rate limit, documents

## 5. Close

- [x] 5.1 `pnpm turbo lint test build --force` passes
- [x] 5.2 Build plan, README, design notes, ADR-001, ADR-002, AGENTS.md "Where to edit", CHANGELOG, AI evidence log
- [x] 5.3 Archive deletes `openspec/specs/reporting/`
