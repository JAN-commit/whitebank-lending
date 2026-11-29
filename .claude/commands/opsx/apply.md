---
description: OpenSpec apply - implement an approved change strictly per its tasks.md
argument-hint: <change-id>
---

Step 3 of the loop in `AGENTS.md` (Working process). Change: $ARGUMENTS

1. Confirm the proposal-verifier verdict for this change is APPROVE (or an ESCALATE John resolved).
   If not, stop and say so.
2. Follow the `openspec-apply-change` skill in `.claude/skills/openspec-apply-change/SKILL.md`.
   Run the CLI as `pnpm exec openspec ...`.
3. Implement strictly per `tasks.md`, in order. No drive-by refactors. Every Scenario gets a test that
   fails without the change. Docs change in the same branch (see "Keep tests and docs in sync").
4. Run `pnpm test` and report the counts. Then hand over to `/spec-review <id>`.
