# AI-Assisted Development and Verification Evidence

Summary of [ai-evidence-log.md](ai-evidence-log.md) (E1 to E10, one entry per stage of the `main` history); each claim cites its entry.

![How I used and controlled the AI: my context, AI build steps, gates and my decisions](ai-workflow.svg)

## i. Task and context

Task: the WhiteBank Lending MVP slice (application, decision, referral approval, booking): F1, F2 and the failure case. Context I gave the AI:

- Challenge mechanics, PRD, participant guide and prototype (E1).
- `docs/build-plan.md`, ADR-001 to ADR-004 and the `AGENTS.md` non-negotiables: centavo money, API-side maker-checker, reproducible decisions, idempotent booking (E1).
- 17 OpenSpec specs (279 Scenarios today), house review skills and a read-only proposal-verifier agent (E1, E2, E10).

## ii to iv. Two worked examples

| | A. Customer catalog permission | B. Demo hint leak |
|---|---|---|
| AI output | Catalog and quote endpoints (E3) | Seed hint naming the expected outcome (E3) |
| What was wrong | No `@Roles`: any role could read customers' income and birth date; found by `/code-review` in a separate agent (E5) | The AI's first fix stripped it in the catalog only; a second review pass found the case list and detail still served it (E5) |
| Correction | Branch and loan officers only; e2e test for 403 and for officer access (E5) | Column never selected (`select: false`); one e2e test over all three responses (E5) |
| Later checks | PR #2 review: fix holds (E7) | PR #2 review: holds; 452 tests, no cache (E7) |

Other corrections: the API accepted a public JWT secret in production, now it refuses to start (E5). The capture form had its own rate and rounding; the AI first moved it into `ui`, then into `shared` so rounding lives in one place (E6). A seed comment the AI left stale was caught in review (E7). The proposal-verifier rejected a first draft; `/spec-review` caught overlong requirements (E9). The PDF and this summary lagged the code and were refreshed (E8, E10).

## v. AI assistance versus my decisions

| AI did | I decided and own |
|---|---|
| Wrote most of the code, tests, specs and docs | Scope and deferrals (E1) |
| Proposed options | Rule values as documented assumptions; approver limits PHP 1,000,000 and PHP 150,000 (E1) |
| Drafted the ADRs | TypeORM, centavos with no `decimal.js`, package layout, lint rules (E1) |
| Built booking and maker-checker | Supervisor as booking checker; one checker action books and disburses (E1, E3) |
| Ran tests and reviews | Remove demo shortcuts (E4), later restore them for Demo Day (E9) |
| Fixed findings | Backend fixes in PR #1, UI fixes in PR #2, all 10 review items fixed (E5, E7) |
| Split the work into commits | Three PRs, small commits; I review and merge every PR (E4, E6, E9) |

## vi. Tools and limitations

Tools: Claude Code (Claude Opus 5.5) with subagents, the only AI tool; OpenSpec CLI; Jest and Vitest; headless Chrome for the PDF (E1, E8).

Limitations:

- The AI wrote most code and this log; I reviewed both, so neither is independent.
- Reviews were by AI subagents, separate from the writer but not independent of the tool (E5, E7).
- No committed browser tests; E9 Scenarios were walked by a one-off script (E4, E6, E9).
- No challenge dev environment yet; Render is the fallback (E8).

---

Word count: under 500 including headings (diagram excluded)
