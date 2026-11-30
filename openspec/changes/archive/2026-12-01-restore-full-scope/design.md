# Design

## Context

See proposal.md for why. The code for every flow exists in commit `a0c8c33` (old full-scope main), but the tree has
moved since the 28 Nov cut:

- One `Init` migration (plus `ApplicantNameParts`) replaced the fourteen old ones; the Render database was created from it.
- KYC and AML screening is now a port (`KycAmlPort`, simulator `kyc_aml`); the old build read a seeded sanctions flag.
  `ENGINE_VERSION` is `engine-1.1.0`.
- The UI was revamped (shadcn facade in `packages/ui/src/ui.tsx`, ADR-003 R5); the old screens do not compile against it.
- `apps/admin` no longer exists; the simulators screen lives in the back office.
- Seeded personas changed (for example `CUST-005` is now Ben Ocampo), so old e2e tests need new fixtures.

## Goals / Non-Goals

**Goals:** each restored flow works end to end through the API and a back office screen, with its e2e test green,
before the next flow starts. F1, F2 and the failure case behave exactly as today.

**Non-Goals:** rewriting the old logic; new behavior beyond `a0c8c33` other than the adaptations below.

## Decisions

- **D1 Restore, not rewrite (John, 30 Nov).** Port each module from `a0c8c33` and adapt it to the current packages.
  Alternative: write each flow again from the specs. Rejected: no time before the 1 Dec deadline. Risk: code John has to
  study again for the defense.
- **D2 One new migration `RestoreFullScope`** after `ApplicantNameParts`, holding everything the old migrations
  `IncomeConfirmation`, `AmlEscalations`, `RuleGovernance`, `Collections`, `HomeLoans` and the matching parts of
  `ReviewFixes` added (minus what `Init` already has, such as `case_documents`). `down()` drops it all. `Init` is not
  edited, so the Render database migrates forward without a reset. Alternative: fold into `Init` (needs a DB reset).
- **D3 Engine `engine-1.2.0`.** Income basis, verified income source, secured trigger, amortizing affordability and
  routing come back. New inputs are optional, so `engine-1.1.0` records replay unchanged (credit-decision scenario
  "Older record still replays").
- **D4 F6 hooks on the current screening.** The escalation opens when the decision declines with `KO_SANCTIONS` from the
  KYC and AML screening. The AML export is a second method on `KycAmlPort`, sharing the `kyc_aml` simulator toggle,
  because it is the same simulated AML provider. Alternative: a separate AML reporting port and toggle (more surface,
  no extra behavior to show).
- **D5 New ports**: `OcrPort` (F3, F4), `AppraisalPort` (F5), `DelinquencyFeedPort` and `CoreServicingPort` (F7), each
  with a fake and a `normal|outage|timeout` toggle (engineering standard 9).
- **D6 Admin screens move into the back office** (`/decisioning`, under an Administration group), not a new app.
  The ADR-002 app list stays the same, but R1's back office screen list and R2 (`decision` has routing and a harness
  again) are amended (task 24.3).
- **D7 Simulators stay open to every staff role** (demo trade-off accepted by John on 29 Nov, kept on 30 Nov). Every
  signed-in staff user, the four restored roles included, reads and changes a simulated service mode, and every role
  sees the Simulated services link, exactly as on `main`. A real bank would limit this to an admin; with real providers
  the switch would not exist. Alternative: only the tenant admin changes a mode (rejected: every role demos an outage
  without a second sign-in, and the e2e helpers and seed keep toggling as Paolo). The ADR-002 29 Nov note "every role
  can still toggle the simulators" stays as is.
- **D8 Personas.** Keep today's seeds. Add Carlo Mendoza (`CUST-017`, home loan), approver Ben Castro (PHP 1,000,000) as
  the third committee member with Rina and Miguel (John, 30 Nov; Teodoro Lim stays removed as decided on 28 Nov), Diane Yu (compliance), Celia Ortiz (credit risk), Leo
  Santiago (tenant admin) and Jun Ramos (collections). Miguel Torres (PHP 150,000) shows the collections authority block.
  Feed loan LN-2024-0918 (102 days past due, PHP 186,500) shows the write-off authority block. Feed borrowers get synthetic names that do not reuse a seeded staff or applicant name.
- **D9 Reports roles** as in `a0c8c33`: loan officer, approver, collections, credit risk, compliance, tenant admin.
- **D11 Committee membership (John, 30 Nov).** Any approver may vote on a committee case, whatever their single-approval
  limit: the three-vote committee is the authority for a secured decision. Alternative: only approvers whose limit is
  at or above the amount (rejected: needs three PHP 4.4M+ approvers and no source asks for it). Recorded as an assumption.
- **D12 Fair collection rules are an assumption (John, 30 Nov).** 08:00 to 20:00 Manila, no Sundays, 3 staff calls per
  account a day, promises up to 30 days ahead, from `a0c8c33`, based on common fair debt collection practice, not on
  the PRD. The same applies to the write-off threshold (91 days past due), the restructure bounds (3 to 36 months,
  holiday up to 3 months) and the rule set parameter bounds in `rule-governance`. LTV exceptions are not restored
  (deferred). All recorded in build plan section 7 (task 24.4).
- **D13 Home loan and intake assumptions (John, 30 Nov).** Home loan PHP 1,000,000 to 15,000,000, 60 to 240 months,
  8.00% a year amortizing, LTV limit 80%, no automatic approval, fire and MRI insurance before booking, payout to the
  developer account; intake files up to 10 MB. Recorded in build plan section 7 (task 24.4).
- **D14 Collections demo clock (John, 30 Nov).** Only `COLLECTIONS`, only with demo controls on, affects the collections
  rules only, every set logged. Alternative: the tenant admin sets it (rejected: needs a second sign-in in the demo).
- **D10 Freeze rule.** Flows are built in parallel tracks on one shared foundation (roles, ports, entities, one
  `RestoreFullScope` migration, seeds). At 09:00 on 1 Dec any flow not finished (API, screen, e2e test green) is removed
  from this change: its own spec folder and tasks are deleted, its requirements and scenarios in the shared deltas
  (`credit-decision`, `loan-application`, `referral-approval`, `loan-booking`, `staff-home`, `permission-aware-actions`,
  `reporting`) are deleted too, its code is not merged, and build plan section 8 keeps it deferred. Reports
  LND-RPT-003 drops if F8 drops; LND-RPT-004 and 005 drop if F7 drops. The foundation tables and seeds of a dropped
  flow stay (unused, listed as a limitation) so the one migration does not change after the freeze. The migration is
  not deployed to Render until the change is merged.

## Risks / Trade-offs

- [Time: one night for six flows] → freeze rule D10; each flow is merged only when its tests pass.
- [Defense: more code to explain (B1)] → `/defense-prep` on F6 and F8 at least; design notes list what was restored.
- [Render migration on an existing database] → run `RestoreFullScope` up and down locally against a database created by
  `Init` before deploying.
- [Old tests assume old personas] → rewrite fixtures per D8; never loosen an assertion to make it pass.
- [F4 seeded Cordillera Foods applicants already have open demo cases (Hannah, Mark, Ana in `demo-cases.ts`)] → the
  F4 e2e runs on a database seeded without demo cases; the manual walk uses a database seeded without `--demo-cases`.

## Migration Plan

1. Local: `pnpm db:up`, migrate, seed, run each flow's e2e spec as it lands.
2. Render: deploy runs migrations forward (`RestoreFullScope`), then the seed adds the new users and applicants.
3. Rollback: revert the merge; `RestoreFullScope.down()` drops the added tables and columns.

## Open Questions

None that change the specs or tasks.
