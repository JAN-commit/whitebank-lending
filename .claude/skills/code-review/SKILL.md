---
name: code-review
description: WhiteBank house code review of the branch diff against AGENTS.md, the ADRs and the codebase conventions. Run after /spec-review and manual testing are clean. Use when the user says "code review", "/code-review", "wb code review" or "house review". In this repo this skill replaces Claude Code's built-in generic /code-review (the setup guide requires `.claude/skills/code-review/`). Run it in a fresh session or a separate agent, not the one that wrote the code.
---

# WhiteBank code review

Question this review answers: "Is this good code by this project's rules?"
It does not check spec conformance; that is `/spec-review`.

## Input
Diff: `git diff main...HEAD` plus uncommitted changes. If the user names a path or commit range, use that.

## Rules
- Read only. Do not edit. Report; the user decides.
- Every finding cites `file:line` and the rule it breaks: `AGENTS.md <section>`, `ADR-00N Rn`, or a named
  convention with an example file that shows the convention.
- Do not report style that the linter or formatter already enforces.

## Checks
1. **Non-negotiables** (`AGENTS.md`):
   - Money is integer centavos end to end. No `parseFloat`, `/ 100` math, `toFixed` on amounts outside display
     formatting. Rounding only through `packages/shared/src/money.ts`.
   - Roles, maker-checker and authority limits enforced in the API (`@Roles`, service checks), not only in `apps/backoffice`.
   - Every state change goes through `CaseService.transition` or writes a case activity row in the same transaction.
   - Decisions store inputs, rule set version and outcome; the engine stays pure (no DB, clock or randomness).
   - Booking and disbursement stay idempotent (key reuse, unique constraints, row lock).
   - External services only through ports in `packages/contracts/src/ports.ts`; each fake in `apps/api/src/simulators/` keeps its outage/timeout toggle.
   - Synthetic data only. Plain hyphens only, no em or en dashes.
2. **ADRs**: nothing breaks an Accepted rule in `docs/adr/`.
3. **Placement**: files sit where the "Where to edit" table in `AGENTS.md` says, and imports follow ADR-002 R2 (no
   package imports an app; `base` never imports `fixtures` or a fake; `decision` stays free of NestJS and TypeORM).
4. **Transactions and concurrency**: state checks happen after `cases.lock(...)` inside the transaction; no read-check-write
   across two transactions.
5. **Errors**: business failures use `DomainError` / `Errors` from `packages/core/src/domain-error.ts` with a stable code
   and a plain-language message (no codes or HTTP status shown in the UI).
   - **No raw enum values in any text a user reads**: error messages (`detail`), banners, toasts, table cells and
     history rows. A status, role, action or mode never appears as `PENDING_MANUAL_REVIEW`, `BRANCH_OFFICER` or
     `APPROVE_WITH_CONDITIONS`. Show its label in sentence case, the same words the UI uses
     (`STATUS_META` / `ROLE_LABEL` in `packages/ui/src/format.ts`), for example "Pending manual review",
     "Branch officer", "Approve with conditions". In API messages, never interpolate `${x.status}`, `${x.role}` or
     similar directly; pass it through the shared label helper. Raw codes belong only in the response's `code` and
     extra fields, which the UI does not print.
   - Flag every `${...status}`, `${...role}`, `${...action}`, `${...mode}` or `${...kind}` inside a message string,
     and any `.replace('_', ' ')` that only replaces the first underscore.
   - Bad: `Maria Santos already has an open Personal loan application (APP-1019, PENDING_MANUAL_REVIEW).`
     Good: `Maria Santos already has an open Personal loan application (APP-1019, Pending manual review).`
6. **Security**: DTOs validate every input (`class-validator`), access checks via `canView` or roles, no secrets or
   personal data in logs, no raw SQL built from input.
7. **Migrations**: schema changes come with a migration in `packages/base/src/database/migrations/` registered in its index;
   no edits to migrations already on `main`.
8. **Tests**: real assertions, nothing skipped (`.skip`, `xit`), weakened or deleted to make it pass. `pnpm test` result is known.

## Output
Findings ranked most severe first:
```
1. [blocking|should-fix|nit] file:line
   Rule: AGENTS.md Non-negotiables / ADR-001 R2 / ...
   Problem: ...
   Fix: ...
```
If there are no findings, print `Clean.`
