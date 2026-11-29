## 1. Types and interfaces

- [x] 1.1 Define report response types (funnel, turnaround, decisions, portfolio, collections, `NotAvailable`) in `packages/base/src/reports/report.types.ts` and mirror them in `packages/ui/src/types.ts`; money fields end in `Centavos` (`bookedPrincipalCentavos`, `outstandingCentavos`, `dpd90OutstandingCentavos`, `writtenOffCentavos`, `recoveredCentavos`)
- [x] 1.2 Define `REPORT_ROLES` (six PRD 4.1 roles) in `packages/base/src/reports/`

## 2. Pure metric functions

- [x] 2.1 `rateTenths` and `tenthsOfHours` with round half up and `null` on zero denominator in `reports/metrics.ts`
- [x] 2.2 Funnel aggregation by channel and product plus total
- [x] 2.3 Stage durations from ordered case activities, by status, team and user, with SLA target from `SLA_HOURS`
- [x] 2.4 Decision mix from latest decision per application classified by `routing.status` (null routing re-derived with `routeDecision` as LIVE), referred split into engine vs automation setting, overrides, reason code counts, STP and override rates
- [x] 2.5 Portfolio buckets (exclude `WRITTEN_OFF`) with total row and `dpd90OutstandingCentavos`; collections rates; not-available entries with reasons
- [x] 2.6 Unit tests `reports/metrics.spec.ts`, one per Scenario: rounding (2 of 3 = 667), empty denominator gives null STP, funnel counts by channel and product with totals (branch booked row, email draft row), referred stage 3.0h within target, 10h stage past target, latest decision wins, kill switch APPROVE not counted as auto-approve, null routing APPROVE counts as auto-approve, buckets from the feed with the Scenario's four accounts (written-off excluded, totals 3 and `8000000`), `rollRates` not available with a reason naming monthly delinquency history, contact rate 250, recovery rate 250

- [x] 2.7 Spec review fixes: route shares returned by the API (`routeShares`), "No reason code" label for an override without a code, unit tests for both

- [x] 2.8 Code review fixes: reason codes counted by code only, labelled on screen by `DECISION_REASON_LABEL` (`packages/ui/src/format.spec.ts`); one `REPORT_ROLES` in `packages/shared/src/roles.ts` used by the API and, through `@whitebank/ui/roles`, by the back office

## 3. API

- [x] 3.1 `ReportsService` with read queries (latest decision via `DISTINCT ON`, activities ordered per case, feed accounts, recoveries and approved write-offs)
- [x] 3.2 `ReportsController` `GET /reports/{funnel,turnaround,decisions,portfolio,collections}` with `@Roles(...REPORT_ROLES)`; register `ReportsModule` in `base.module.ts`
- [x] 3.3 e2e `apps/api/test/reports.e2e-spec.ts`: credit risk 200; branch officer and loan ops 403; no token 401; funnel counts change by the cases the test creates; decision mix counts a retried outage once as auto-approve; override reason counted; reports write no case activity rows
- [x] 3.4 e2e: credit risk and tenant admin get 403 on a case action (recommend) to prove back office sign-in gives no case powers

## 4. Back office screens

- [x] 4.1 Allow `CREDIT_RISK` and `TENANT_ADMIN` on the back office login; landing `/reports/funnel`; sidebar for them = Reports group + admin console link
- [x] 4.2 Reports nav group in `components/Shell.tsx` for the six roles
- [x] 4.3 Pages `app/reports/{funnel,turnaround,decisions,portfolio,collections}/page.tsx`: tables with plain-language labels, percentages from tenths, money via `formatPeso`, a definition note per metric, not-available reason shown, API error shown with the shared error component
- [x] 4.4 Walk every Scenario in the app; the two back office screen Scenarios (credit risk landing and sidebar, branch officer without Reports) are covered by this manual walk only, the API side by 3.3 and 3.4 (no browser test suite in this repo). Walk list: (Celia sign-in, Grace no Reports link and direct URL refused, each report with seeded data)

- [x] 4.5 Spec review fix: sidebar per role and landing as plain data in `lib/nav.ts`, unit tested in `lib/nav.test.ts` (vitest) for the two screen Scenarios

## 5. Docs and evidence

- [x] 5.1 `docs/build-plan.md`: move RPT-001 to 005 into scope (John's decision 27 Nov), keep RPT-006/007 and the not-available metrics deferred
- [x] 5.2 `docs/design-notes.md`: reports in the system view, the not-available metrics as limitations, "reconsider if" for live queries
- [x] 5.3 `README.md`: Reports screens and who can see them; credit risk and tenant admin can sign in to the back office
- [x] 5.4 `docs/ai-evidence-log.md`: new E entry (AI drafted, John decided D1, D3, D7 scope)
- [x] 5.5 Update QA checklist artifact UC-24 status after the walk-through
