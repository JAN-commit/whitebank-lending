## 1. Packages and types first
- [x] 1.1 Add `packages/config` (tsconfig base) and workspace wiring.
- [x] 1.2 Add `packages/shared` (money, roles) and move `money.spec.ts` there. Same step: ADR-001 dated amendment for the
  new money and format paths (R2, R4).
- [x] 1.3 Add `packages/contracts` (ports, tokens, `BureauReport`, `ExternalServiceError`), with `sampleFiles()` on
  `DocumentOcrPort` and `sampleProperties()` on `AppraisalPort`.
- [x] 1.4 Add `packages/decision` (engine, rule sets, routing, harness) with its specs.
- [x] 1.5 Add `packages/fixtures` (seed data only).
- [x] 1.6 Add `packages/core` (DomainError, filter, guard, decorators, bigint transformer).

## 2. Feature modules
- [x] 2.1 Move feature modules, entities and migrations to `packages/base`; add `BaseModule`, `BASE_ENTITIES`, `MIGRATIONS`.
  Intake and property catalog controllers read sample lists through their ports.
- [x] 2.2 Slim `apps/api` to bootstrap, global `SimulatorsModule`, seed runner, data source; move the money vs core fake test.
- [x] 2.3 Point e2e tests at package imports; no assertion changes.

## 3. Web apps
- [x] 3.1 Add `packages/ui` from `apps/web/components` and `apps/web/lib`.
- [x] 3.2 Rename `apps/web` to `apps/backoffice`; drop Decisioning and Simulators routes; link to admin.
- [x] 3.3 Add `apps/admin` with login, Decisioning and Simulators.
- [x] 3.4 Add `apps/web` placeholder.
- [x] 3.5 CORS for the three origins; `.claude/launch.json` entries.

## 4. Verify and document
- [x] 4.1 `pnpm build`, `pnpm lint`, `pnpm test` (unit + e2e) pass. Test counts match the baseline taken before the move
  (27 Nov 2026: 54 unit, 115 e2e, all passing); no test dropped or weakened.
- [x] 4.2 Walk login, an application, Decisioning and Simulators in the browser.
- [x] 4.3 Update AGENTS.md (both tables), README, design notes, spec `Code:` lines, build plan section 10 paths, skills,
  evidence log.
