---
description: OpenSpec propose - create openspec/changes/<id>/ (proposal, specs, design, tasks), then run the proposal gate
argument-hint: <change-id or short description>
---

Step 2 of the loop in `AGENTS.md` (Working process). Change: $ARGUMENTS

1. Follow the `openspec-propose` skill in `.claude/skills/openspec-propose/SKILL.md`.
   Run the CLI as `pnpm exec openspec ...`.
2. Obey the rules in `openspec/config.yaml` (ticket key, modules named, out of scope, GIVEN/WHEN/THEN
   Scenarios, a test task for every Scenario).
3. Run `pnpm exec openspec validate <id> --strict` and fix every error.
4. Run the `proposal-verifier` agent (`.claude/agents/proposal-verifier.md`) on the change id and show
   its `VERDICT` and `REASON` verbatim. No code until it says APPROVE, or John resolves an ESCALATE.
5. Stop. Do not start `/opsx:apply` in the same turn.
