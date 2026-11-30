# AI-Assisted Development and Verification Evidence

Summary of [ai-evidence-log.md](ai-evidence-log.md) (E1 to E17); each claim cites its entry.

![How I used and controlled the AI: my context, AI build steps, gates and my decisions](ai-workflow.svg)

## i. Task and context

Task: the MVP slice from application to booking: F1, F2 and the failure case; later F3-F8 and reports (E17). Context I gave the AI:

- Challenge mechanics, PRD, participant guide and prototype (E1).
- `docs/build-plan.md`, ADR-001 to ADR-004 and the `AGENTS.md` non-negotiables: centavo money, API-side maker-checker, reproducible decisions, idempotent booking (E1).
- 24 OpenSpec specs (445 Scenarios), house review skills and a read-only proposal-verifier agent (E1, E2, E10, E11).

## ii to iv. Two worked examples

| | A. Customer catalog permission | B. Demo hint leak |
|---|---|---|
| AI output | Catalog and quote endpoints (E3) | Seed hint naming the expected outcome (E3) |
| What was wrong | No `@Roles`: any role could read customers' income and birth date; found by `/code-review` in a separate agent (E5) | The first fix covered the catalog only; a second review found the case list and detail still served it (E5) |
| Correction | Branch and loan officers only; e2e tests for 403 and officer access (E5) | Column never selected; one e2e test over all three responses (E5) |
| Later checks | PR #2 review: fix holds (E7) | Holds; 452 tests, no cache (E7) |

Other corrections: the API refuses to start in production with a public JWT secret (E5); duplicated rounding moved to `shared` (E6); the proposal-verifier rejected two drafts (E9, E11); a full scan found a spec the code had outgrown and an unrun test count, both fixed (E14).

## v. AI assistance versus my decisions

| AI did | I decided and own |
|---|---|
| Wrote most code, tests, specs and docs | Scope and deferrals (E1) |
| Proposed options | Rule values; approver limits PHP 1,000,000 and PHP 150,000 (E1) |
| Drafted the ADRs | TypeORM, centavos, package layout, lint rules (E1) |
| Built booking and maker-checker | Any other loan ops user is the booking checker, one role as in PRD 4.1 (E3, E16); one checker action books and disburses (E1) |
| Ran tests and reviews | Remove demo shortcuts (E4), later restore them (E9) |
| Fixed findings | Which findings to fix (E5, E6, E7, E14); all that fit the PRD (E17) |
| Ran track agents | Full scope, 4+1 tracks (E17) |
| Split work into commits | 17 merged PRs, the restored flows in PR #20; I review and merge every PR (E4, E6, E9, E11, E17) |

## vi. Tools and limitations

Tools: Claude Code (Claude Opus 5.5) with subagents, the only AI tool; OpenSpec CLI; Jest, Vitest, node --test; Playwright and headless Chrome (E9, E10).

Limitations:

- The AI wrote most code and this log; I reviewed both, so neither is independent.
- Reviews ran in separate AI agents, never a different tool (E5, E7, E11).
- No committed browser tests; screens were walked, the restored flows by the AI on my ask (E9, E11, E17).
- Render's free plan sleeps when idle (E8).
