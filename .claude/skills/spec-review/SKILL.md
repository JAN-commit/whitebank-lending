---
name: spec-review
description: Check that an applied OpenSpec change matches its specs, tasks and tests. Run after /opsx:apply and before /code-review. Use when the user says "spec review", "/spec-review <change-id>", or asks whether a change does what its spec says.
---

# Spec review

Question this review answers: "Does the code do exactly what the change's specs say, no more and no less?"
It does not judge code quality; that is `/code-review`.

## Input
A change id under `openspec/changes/<id>/`. If none is given, list `openspec/changes/` (excluding `archive/`) and ask.

## Rules
- Read only. Do not edit code, specs or tasks. Report; the user decides what to fix.
- Cite `file:line` on every finding.
- Read `proposal.md`, `tasks.md`, `design.md` (if any) and every `specs/<capability>/spec.md` delta in the change,
  plus the current `openspec/specs/<capability>/spec.md` each delta modifies.
- Diff to review: `git diff main...HEAD` plus uncommitted changes (`git diff`, `git status`).

## Checks
1. **Tasks**: every task in `tasks.md` is checked, and the code shows it is really done (not just ticked).
2. **Requirements**: every ADDED or MODIFIED Requirement and every Scenario is implemented. REMOVED ones are really gone.
3. **Tests per Scenario**: each Scenario has a test (unit in `packages/*/src/**/*.spec.ts` or `apps/api/src/**/*.spec.ts`, or e2e in `apps/api/test/`)
   that would fail without the change. Name the test for each Scenario. A Scenario with no test is blocking.
4. **No unspecified behavior**: the diff does nothing the specs do not describe (new endpoints, status changes,
   error codes, fields, UI actions). Unspecified behavior is blocking unless it is a pure refactor.
5. **Project rules touched by the change** (from `AGENTS.md`): money in integer centavos, role and authority checks in
   the API, case activity row on every state change, decision inputs and rule set version stored, idempotent booking.
6. **Docs**: if behavior a user or reviewer sees changed, `docs/build-plan.md` (status sections) or `docs/design-notes.md`
   is updated, and `docs/ai-evidence-log.md` has a row.
7. **Validation**: `pnpm exec openspec validate <id> --strict` passes. Run it and quote the result.

## Output
```
Spec review: <change-id>

Blocking
- [check #] file:line - what is wrong - which Requirement/Scenario

Non-blocking
- [check #] file:line - what to improve

Scenario -> test map
- <Scenario name>: <test file>:<line> "<test name>" | MISSING
```
If there are no findings, print `Clean.` and the Scenario -> test map.
