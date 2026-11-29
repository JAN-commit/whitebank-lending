---
description: OpenSpec archive - merge the change's spec deltas into openspec/specs/ and move it to archive
argument-hint: <change-id>
---

Last step before the PR in `AGENTS.md` (Working process). Change: $ARGUMENTS

1. Only after `/spec-review`, the manual Scenario walk, `/code-review` and `/wb-done` are clean.
   If any is not, stop and say which.
2. Follow the `openspec-archive-change` skill in `.claude/skills/openspec-archive-change/SKILL.md`.
   Run the CLI as `pnpm exec openspec ...`.
3. Show `git diff --stat openspec/specs/` and check each merged Requirement reads correctly. Specs stay
   flat at `openspec/specs/<capability>/spec.md`.
4. Draft the PR from `.github/pull_request_template.md` and show it to John. Do not push or open it
   without his OK. Agents never approve or merge.
