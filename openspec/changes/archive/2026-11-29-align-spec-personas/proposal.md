F2 (authority limit) and the failure case (screening outage): spec personas aligned with the seed and tests.

## Why

Three Scenarios name people the app no longer seeds, so the specs disagree with the seed data and the tests that prove
them (AGENTS.md: specs win over code, and a mismatch must be flagged, not left). Andrei chose on 29 Nov 2026 that the
docs follow the code, through an OpenSpec change.

- `referral-approval` "Approver above limit, then escalation" names Jose Santos (PHP 250,000). The seed replaced him
  with Miguel Torres (PHP 150,000) on 28 Nov 2026 (test workbook alignment); `apps/api/test/security.e2e-spec.ts`
  uses Miguel on a PHP 400,000 case.
- `credit-decision` "Knockout still declines during a screening outage" names Teodoro Bautista; the test uses Ben
  Ocampo (`CUST-005`), the seeded age knockout.
- `credit-decision` "Identity not verified refers" names Arnel Pascual, who is not seeded; the test uses a seeded
  applicant under a reference the screening service does not know.

## What Changes

- Persona names and the approver limit in those three Scenarios only. No requirement text, rule, status, error code
  or test changes.

## Modules that change

- None. Specs only: `openspec/specs/referral-approval/spec.md`, `openspec/specs/credit-decision/spec.md`.

## Capabilities

- `referral-approval`: MODIFIED "Approval within authority limit" (Scenario persona).
- `credit-decision`: MODIFIED "KYC and AML screening" (two Scenario personas).

## Out of scope

- Behavior, seed data and tests. The docs that carried the same stale names (`docs/build-plan.md`,
  `docs/design-notes.md`) are fixed in the same branch without a spec delta.
