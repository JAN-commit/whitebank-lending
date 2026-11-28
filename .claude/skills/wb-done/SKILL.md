---
name: wb-done
description: Bring tests, specs, migrations, seeds, README, design notes, ADRs and the AI evidence log up to date with the current change before it is called done or committed. Use after any code change, before a commit, or when the user says "wb done", "/wb-done", "update tests and docs", "i-update ang test at docu", "sync docs".
---

# WhiteBank done check

Question this answers: "Did this change update everything it touches, not just the code?"
It runs on every change, small ones included. It is not a code review (`/code-review`) or spec check (`/spec-review`).

## Input
Uncommitted changes plus `git diff main...HEAD`. If the user names files or a commit range, use that.

## Steps
1. List the changed files (`git status --short`, `git diff --stat main...HEAD`) and group them by area.
2. Walk the "Keep tests and docs in sync" table in `AGENTS.md`, row by row. For each row, decide: needs update / already updated / not touched.
3. Make the updates that are clearly implied by the diff:
   - Tests: add or extend the unit or e2e test that would fail without the change. Real assertions; never `.skip`, weaken or delete a test.
   - Migration: schema change without a migration, or a migration not registered in `migrations/index.ts`.
   - README: new run step, demo user, env var, simulator toggle or screen.
   - `docs/design-notes.md`: lifecycle, data model, security or limitations text that the change made wrong.
   - `docs/ai-evidence-log.md`: add the next `E<n>` entry in the existing format (task, context, AI output, verification, corrections, John's decision) for meaningful AI work.
4. Do not edit these on your own; list them for John instead:
   - `docs/build-plan.md` (source of truth) and `openspec/specs/` (change them through an OpenSpec change).
   - A new ADR (draft it only if John asks).
   - Any case where code and spec or build plan disagree: stop and flag, do not pick one.
5. Run `pnpm test`. If e2e tests were touched and the DB is up, run them too. Report the real result.
6. Check new text for em or en dashes and real-person data; fix them.

## Output
```
Updated:
- <file> - <what and why>
Not needed:
- <row> - <reason>
Needs John:
- <file or decision> - <why>
Verified: <commands run and results>
Not verified: <what and why>
```
