# Design

## Context

See proposal.md - Why. Today the engine (`packages/decision/src/engine.ts`, `engine-1.1.0`) always computes the score
from a points scorecard over bureau features, measures DTI with the largest (last) installment at the grade-free
affordability rate (160 bp) in floored tenths of a percent, knocks out above 50% and refers above 40%. The decision
service calls the KYC and AML screening and the bureau one after the other, always both. Replay re-runs the current
engine on stored inputs with the stored rule set and deep-compares the whole result, including `engineVersion`.
Seed is an upsert by email (users) and ref (applicants); `--reset` truncates case tables but keeps users and applicants.

## Goals / Non-Goals

**Goals:** every workbook figure for seeded applicants (score, grade, DTI to two decimals, outcome, reason) comes out
of the real engine; old PL-RS-1/2 decisions still replay as `matches: true`.

**Non-Goals:** renaming reason codes or statuses; multi-role users; changing pricing, bands, grades or schedules (they
already match the workbook).

## Decisions

1. **Score source is a rule set option, not a new engine.** `RuleSetConfig` gets optional `scoreSource: 'SCORECARD' |
   'BUREAU'` (missing = `SCORECARD`). PL-RS-3 sets `BUREAU`; the breakdown is one row, "Bureau score". The bureau report
   type gets optional `score: number | null`. *Alternative considered:* tune bureau profiles so the points scorecard
   lands on each of 16 workbook scores. Rejected by John: coarse points make several targets unreachable without odd
   data, and the workbook states the score as a bureau output.
2. **DTI method is a rule set option.** Optional `dtiMethod: 'LARGEST_INSTALLMENT' | 'REGULAR_INSTALLMENT_EXACT'`
   (missing = old). The new method uses `floor(P/n) + floor(interest/n)` at `affordabilityRateBp` 180, compares
   `debt * 100 > maxDtiPct * income` in integers, and reports `dtiPct` rounded half-up to hundredths. The suggestion
   step-down uses the same method. PL-RS-3: `maxDtiPct` 40, `dtiReferPct` 40 (so `RF_DTI` can no longer fire; it
   stays for older sets). *Alternative:* change the existing method for everyone. Rejected: it would change replay of
   stored decisions (exactly what the replay requirement forbids).
3. **Engine version stays `engine-1.1.0`.** Replay deep-compares `engineVersion`, so a bump would make every stored
   decision report `matches: false`. New behavior is reachable only through the new rule set fields, so old inputs
   give byte-identical results; an engine test replays a fixed PL-RS-2 result to prove it. *Alternative:* bump and
   exclude `engineVersion` from the comparison; deferred because it changes replay semantics.
4. **Sanctions before bureau in the service.** Screen first; on a sanctions match store `bureau: null` and
   `bureauError: 'SKIPPED_SANCTIONS'`. The engine already declines on knockouts before reading the bureau, so replay
   is unaffected.
5. **Seed data shape.** Applicants keep the existing columns; workbook gaps (CIF, employment years, salary crediting)
   get synthetic values that PL-RS-3 does not read. Bureau profiles become per applicant (`bureauProfileKey` = ref)
   carrying score and trade lines. KYC profile: A03 sanctions match, everyone verified.
6. **Reset removes stale rows.** `resetAndSeed` deletes applicants and users not in the seed after truncating case
   data. Normal boot seed stays add-or-update only.

## Risks / Trade-offs

- [Existing e2e tests rely on CUST refs, old users and scorecard figures] -> Update them in this change; scorecard
  tests keep running against PL-RS-2 inputs in engine unit tests.
- [Dev database has old cases referencing old applicants] -> Run `seed --reset`; documented in README.
- [Skipping the bureau on sanctions hides bureau data from reviewers] -> Declined case; the workbook says it is never
  scored.
- [Keeping `engine-1.1.0` while behavior grows] -> Recorded in design notes; the rule set version is the real key.

## Migration Plan

No schema change (`score` lives in the JSON inputs; rule set config is JSON). Deploy, then `pnpm --filter
@whitebank/api seed -- --reset` on demo databases. Rollback: revert the commit and reset again; PL-RS-3 rows in
`rule_sets` are harmless if left.
