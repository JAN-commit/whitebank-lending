# AGENTS.md

WhiteBank Lending MVP. Personal loan: application -> automated decision -> referral review/approval -> booking.

## Source of truth
1. `docs/build-plan.md` (lifecycle, data model, acceptance criteria, build order).
2. `openspec/specs/` once a capability is specced. Specs win over code.
If code and these disagree, stop and flag it; do not silently pick one.

## Where to edit
| What | Where |
|---|---|
| API feature modules, services, controllers, AuthGuard | `packages/base/src/<module>/` |
| Decision engine and rule sets (pure) | `packages/decision/src/` |
| Money, rounding, roles (no framework) | `packages/shared/src/` |
| Port interfaces, tokens, port data types | `packages/contracts/src/` |
| DomainError, problem-details filter, role and user decorators, rate-limit config | `packages/core/src/` |
| Simulated external services (one fake per port, with outage/timeout toggle) | `apps/api/src/simulators/` |
| DB entities and migrations | `packages/base/src/<module>/*.entity.ts`, `packages/base/src/database/migrations/` |
| Seed data / seed runner | `packages/fixtures/src/` / `apps/api/src/seed/` |
| API bootstrap and wiring, e2e tests | `apps/api/src/main.ts`, `app.module.ts`, `apps/api/test/` |
| Staff screens (back office, :3000) | `apps/backoffice/app/` |
| Simulator toggles (back office screen, PRD 5.1) | `apps/backoffice/app/simulators/` |
| Customer landing page (static, no form, :3003) | `apps/web/app/` |
| Shared React components, API client, session, formatting | `packages/ui/src/` |
| shadcn/ui primitives (apps use the facade in `ui.tsx`, ADR-003 R5) | `packages/ui/src/components/ui/` |
| Zod form schemas and form helpers (ADR-003 R6) | `packages/ui/src/schemas/`, `packages/ui/src/form.tsx` |
| Shared TypeScript and ESLint config, package boundary matrix and lint standards (ADR-004) | `packages/config/`, `packages/config/eslint/boundaries.mjs` |
| Specs and changes | `openspec/` |
| `/opsx:*` commands, review skills, proposal-verifier agent | `.claude/commands/opsx/`, `.claude/skills/`, `.claude/agents/` |
| CI (affected packages only) and PR template | `.github/workflows/ci.yml`, `.github/pull_request_template.md` |
| Design notes, AI evidence | `docs/` |

Package boundaries are in ADR-002 R2 (one-way dependencies; `base` never imports `fixtures` or a fake).

## Non-negotiables
- Money is integer centavos (`bigint` column, `bigint`/number in code). No floats for money. Rounding rule lives in one function with tests.
- Roles, maker-checker and authority limits are checked in the API. UI hiding is cosmetic only.
- Every decision stores its inputs, rule set version and outcome; re-running it must give the same result.
- Booking and disbursement are idempotent (idempotency key + unique constraints). Never create a second loan account for one application.
- Every state change writes a case activity row (who, what, when).
- External services only through their interface. Each fake has an outage/timeout toggle.
- Synthetic data only. No real names of real people, no real credentials.
- Plain hyphens only, never em or en dashes, in code, docs and commits.
- Never log secrets, tokens or personal data (passwords, session tokens, customer names, IDs, contact details).

## Working process
- Loop for non-trivial changes: `/opsx:explore` -> `/opsx:propose` -> proposal-verifier agent (APPROVE before code) -> `/opsx:apply` -> `/spec-review` until clean -> walk every Scenario in the app -> `/code-review` until clean -> `/wb-done` -> `/opsx:archive` -> PR using `.github/pull_request_template.md`.
  The `/opsx:*` commands live in `.claude/commands/opsx/` and use the OpenSpec skills committed in `.claude/skills/openspec-*`. `/code-review` is the house review in `.claude/skills/code-review/` (it replaces Claude Code's built-in generic review in this repo); run it in a fresh session or separate agent.
- Non-trivial changes need `openspec/changes/<id>/` (proposal, spec deltas, tasks) before any code. Implement strictly per `tasks.md`: no drive-by refactors. Every Scenario gets a test. Docs change in the same PR.
- Accepted decisions live in `docs/adr/` with numbered rules (ADR-001 R1). Cite them in reviews and PRs.
- Small changes. Write or update the test with the change. `pnpm test` must pass before commit. To prove tests ran today and not from the Turborepo cache, use `pnpm turbo test --force` (e2e needs `pnpm db:up`).
- Demo Day practice: `/defense-prep <topic> [explain|drill|debug|wrap-up|full]` (read-only; personal notes go to the gitignored `_brief/defense/`).
- Commits: `<type>: <summary>` (feat, fix, test, docs, chore, refactor). Never include the change id.
- PR titles: `<type>: <summary> (<change-id>)`, for example `feat: align with the reference stack (adopt-reference-stack)`.
  A PR with no OpenSpec change uses the commit format alone (ADR-003 R7).
- Every OpenSpec change and every `feat`, `fix` or `refactor` lands through a branch and a PR merged with a merge commit by John. A small `docs:` or `chore:` commit with no behavior change may go straight to `main`, with John's OK.
- Agents never approve or merge. Only John approves and merges a PR. Agents may push a branch and open a PR only with John's OK, after showing him the draft; never create repos.

## Keep tests and docs in sync (every change, no reminder needed)
Before saying a change is done or committing, update what it touches in the same change. Run `/wb-done` to check.
| If you changed | Also update |
|---|---|
| API behaviour, rule, guard, endpoint | Unit test (`*.spec.ts` next to the code in its package) or e2e test (`apps/api/test/`) that fails without the change |
| Money or rounding | `packages/shared/src/money.spec.ts`; `docs/adr/001-*` if a rule moves |
| Behaviour a spec covers | `openspec/specs/<capability>/spec.md` via an OpenSpec change. If code and spec disagree, stop and flag |
| Entity or column | Migration in `packages/base/src/database/migrations/` + register it in `index.ts` |
| New role, state, demo user, screen or flow | Seed data (`packages/fixtures/src/`) and `README.md` (run steps, demo users, simulated services) |
| Lifecycle, data model, security boundary, limitation | `docs/design-notes.md` (and `docs/system-view.svg` if the picture changes) |
| Scope or acceptance criteria | `docs/build-plan.md`: flag to John first, it is the source of truth |
| A decision with lasting rules | New ADR in `docs/adr/` with numbered rules |
| Package layout or a dependency between packages | ADR-002, the "Where to edit" table above, and `ALLOWED` in `packages/config/eslint/boundaries.mjs` (ADR-004 R5) |
| Meaningful AI-generated work | New `E<n>` entry in `docs/ai-evidence-log.md` |
Nothing to update for a row? Say so in the change summary instead of skipping it silently.

## Required output after each change
- Specs relied on (`openspec/specs/...`) and the change folder (`openspec/changes/<id>/`), or "no OpenSpec change".
- Tasks done (from `tasks.md`) and spec gaps found (behavior no spec describes, or code that disagrees with a spec).
- What changed, how it was verified (commands run and results), what was not verified.

Add a row to `docs/ai-evidence-log.md` for meaningful AI-generated work.
