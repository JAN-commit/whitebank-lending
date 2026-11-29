## Why
All backend code lives in one NestJS app and all staff screens in one Next.js app. Boundaries that AGENTS.md and
ADR-001 depend on (pure decision engine, external services only through ports, money rounding in one place) are
conventions, not enforced. Rule administration and staff operations share one web app. ADR-002 records the new layout.

## What Changes
- Add `packages/shared`, `contracts`, `decision`, `fixtures`, `core`, `base`, `ui`, `config` (ADR-002 R2).
- Move API feature modules, entities and migrations into `packages/base`; `apps/api` keeps bootstrap, wiring,
  simulator fakes, seed runner and e2e tests.
- Rename `apps/web` to `apps/backoffice` (port 3000, staff screens).
- Add `apps/admin` (port 3002) with the Decisioning and Simulators screens moved out of the backoffice.
- Add `apps/web` (port 3003) as an empty customer-site shell.
- `DocumentOcrPort` and `AppraisalPort` gain read-only sample-list methods so controllers stop importing fakes.
- Update both path tables in `AGENTS.md` ("Where to edit", "Keep tests and docs in sync"), README, design notes, skills
  and launch config. ADR-001 R2 and R4 paths change by a dated amendment in the same step as the money move.
- Path-only updates, no behavior change: the `Code:` pointer lines in the three `openspec/specs/*/spec.md` files and the
  test-file paths in `docs/build-plan.md` section 10.

## Capabilities
### New Capabilities
None.
### Modified Capabilities
None. API routes, request and response bodies, roles, authority limits, database schema and migrations are unchanged.
Every existing unit and e2e test must pass unchanged in its assertions; only import paths move.

## Out of scope
- Borrower self-service and any customer screen beyond a placeholder (still deferred, build plan section 8).
- New users or roles admin screens.
- Any change to business rules, money rounding, migrations or seed values.
- Publishing packages outside this repo.

## Impact
- Code: every file under `apps/api/src` and `apps/web`.
- Dev: `pnpm dev` runs the package watchers, API, backoffice, admin and web. CORS allows the three web origins.
- Docs: AGENTS.md (both tables), ADR-001 (amendment), ADR-002, README, design notes, spec `Code:` lines, build plan
  section 10 paths, `.claude/skills/*`, `.claude/launch.json`.
