# AI-Assisted Development and Verification Evidence

Summary of [ai-evidence-log.md](ai-evidence-log.md) (E1 to E39); each claim cites its entry.

![How I used and controlled the AI: my context, AI build steps, gates and my decisions](ai-workflow.svg)

## i. Task and context

Task: the WhiteBank Lending MVP (application, automated decision, referral approval, booking). F3 to F8 were built, then cut (E13, E39). Context I gave the AI:

- Challenge mechanics, PRD, participant guide and prototype (E1).
- `docs/build-plan.md` and the `AGENTS.md` non-negotiables (integer-centavo money, API-side maker-checker, reproducible decisions, idempotent booking) (E2).
- OpenSpec specs, numbered ADRs, review skills and a read-only proposal-verifier agent (E11, E16).

## ii to iv. Two worked examples

| | A. Authority limit (permission check) | B. "All tests pass" claim |
|---|---|---|
| AI output | `review.service.ts`: override detection, authority-limit check, maker-checker (E2) | The AI told me "133 e2e passed" from `pnpm test` (E21) |
| What was wrong | The "approval blocked" audit row was written in the transaction that then threw, so the rollback erased it; caught by e2e tests on real Postgres (E2) | A direct e2e run failed: Docker was down, so the green result was a Turborepo cache replay (E21) |
| Correction | Audit row moved to its own transaction; the e2e test checks the case history (E2) | Re-run without cache: e2e 133/133. `AGENTS.md` now requires `pnpm turbo test --force` as proof (E21) |
| Later checks | Block seen in the browser (E4) and after the scope cut (E39) | PRs #2 to #5 each re-tested with `--force` (E23) |

Other corrections:

- Replay compared `JSON.stringify` output, but `jsonb` reorders keys; fixed with a structural compare and a tamper test (E2).
- The proposal-verifier rejected `base` importing `fixtures` (E16), a straight-through rate overstated under the kill switch (E18), and a check order that broke F1 acceptance (E31).

## v. AI assistance versus my decisions

| AI did | I decided and own |
|---|---|
| Wrote most of the code, tests, specs and docs | Scope, deferrals, and rule values as documented assumptions (E1, E6) |
| Proposed options | Bureau outage goes to manual review; one checker action books and disburses (E2) |
| Ran tests and reviews | Approver limits PHP 1,000,000 and PHP 150,000 (E6, E42) |
| Fixed findings | TypeORM (E1); no decimal.js (E20); one test database with a lock (E15); an insert sequence for document order (E19) |
| Drafted the booking checker | A supervisor role, not a user flag; the check order (E31) |
| Merged PRs #2 to #6 | Told the AI to merge them (E23) |
| Cut the scope | Only F1, F2, the failure case and five roles (E39) |

## vi. Tools and limitations

Tools: Claude Code (Claude Opus 5.5), the only AI tool, with subagents; OpenSpec CLI; Jest; headless Chrome (E7, E11).

Limitations:

- The AI wrote most code and this log; I reviewed both, so neither is independent.
- Reviews were partly AI subagents; one spec review was done by the same AI that wrote the code (E18).
- No browser tests; screens were walked by hand, some never (E3, E13, E23).
- CI was red on `main` on 29 Nov (a lint test timed out). No challenge dev environment; Render is the fallback (E38).
- PRs #2 to #5 were opened on 28 Nov, after the commits reached `main`; they do not prove earlier review (E22, E23).
- After the scope cut the branch history was regrouped; the original commits are on tag `archive/full-scope` (E39).

---

Word count: 499, under the 500 limit (excluding headings and diagram)
