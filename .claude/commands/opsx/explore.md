---
description: OpenSpec explore - think through an idea or problem before proposing a change (no code)
argument-hint: <idea, ticket or question>
---

Step 1 of the loop in `AGENTS.md` (Working process). Topic: $ARGUMENTS

1. Follow the `openspec-explore` skill in `.claude/skills/openspec-explore/SKILL.md`.
   Run the CLI as `pnpm exec openspec ...` (it is a dev dependency, not a global install).
2. Read before suggesting anything: `docs/build-plan.md` (source of truth), the matching
   `openspec/specs/<capability>/spec.md`, the ADRs in `docs/adr/`, and the module code named in the
   "Where to edit" table of `AGENTS.md`.
3. Do not write code or create a change folder. End with: the specs and ADRs relied on, open
   questions for John, trade-offs as choices (with the option not taken), and a suggested change id
   for `/opsx:propose`.
