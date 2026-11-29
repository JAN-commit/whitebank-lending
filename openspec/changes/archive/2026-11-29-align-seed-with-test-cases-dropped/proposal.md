> **Status: dropped, not implemented (29 Nov 2026, Andrei).** Superseded by later decisions: the seed was aligned to the workbook in E42 without a new rule set, then Ella Reyes and Lorna Pineda were kept as booking checkers and the demo case set, walks and video were built on that seed. Implementing this change would replace all applicants, remove users the demo depends on and switch the active rule set to PL-RS-3 days before submission. PL-RS-2 stays active. The spec deltas below were never merged into `openspec/specs/`; the tasks were never started.

F1, F2 and the failure paths (docs/build-plan.md): align the demo data and rule set with `WhiteBank-Test-Cases.xlsx`.

## Why

John's test workbook cannot be run against the app today: applicants, staff users, scores and the debt-to-income rule
all differ, so expected results fail for data reasons, not bugs. Seeding its data lets each case be walked on
`/applications/new` as written.

## What Changes

- **BREAKING (demo data)** Seeded applicants become the workbook's A01-A16 (refs `A01`...`A16`), replacing CUST-001 to CUST-014.
- **BREAKING (demo data)** Staff users follow the workbook: `paolo.tan`, `rina.aquino` (PHP 1,000,000), `liza.cruz` (PHP 150,000), `marco.bautista`, `ana.reyes` (loan ops supervisor), all `@whitebank.test`. Grace Lim (branch officer) and Andrea Lim (second officer) stay; Jose, Teodoro and Ella are removed.
- The simulated bureau report carries a score per applicant (the workbook's "Bureau score"), plus trade lines.
- New active rule set PL-RS-3: score comes from the bureau report; debt-to-income uses a stress installment at 1.8% a month (add-on, regular installment), is shown to two decimals, and declines above 40% by an exact integer comparison. PL-RS-1 and PL-RS-2 are unchanged so their decisions still replay.
- When screening returns a sanctions match, the bureau is not called.
- `seed --reset` also removes applicants and users that are no longer in the seed.

## Capabilities

### New Capabilities
- `demo-data`: which synthetic applicants, staff users and simulator profiles the system is seeded with, and how a reset replaces them.

### Modified Capabilities
- `credit-decision`: knockout threshold and DTI method under PL-RS-3, score from the bureau, sanctions before bureau, scenarios renamed to the new applicants.
- `referral-approval`: authority scenario uses Liza Cruz (PHP 150,000).
- `loan-booking`: scenarios use Ana Reyes as the supervisor.

## Impact

- `packages/contracts/src/` (bureau report gets `score`), `packages/decision/src/` (PL-RS-3, engine options), `packages/base/src/decision/` (sanctions before bureau), `packages/fixtures/src/` (users, applicants, profiles), `apps/api/src/simulators/` (bureau and KYC fakes read the new profiles), `apps/api/src/seed/` (reset removes old rows), `apps/api/test/` and `scripts/demo-cases.mjs` (new refs), README, design notes.

## Out of scope

- Dan Torres and multi-role users (MC-02, DUP-05 stay Blocked).
- Renaming reason codes or statuses to the workbook's (`REF_*`, `DECL_SCORE`, bureau outage as Referred): the app keeps `RF_*`, `DC_LOW_SCORE` and `PENDING_MANUAL_REVIEW`.
- Income basis "lower of declared and verified" (no seeded applicant has verified above declared).
- Usernames without a domain: login stays by email.
- Running the workbook's other test cases.
