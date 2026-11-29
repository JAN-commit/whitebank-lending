## Context
See ADR-002. Current import tangles that the move must untangle:
- `common/money.spec.ts` imports `effectiveMonthlyRate` from `simulators/fake-core-banking`.
- `intake.controller` and `collateral.controller` import sample lists from fakes.
- `decision/engine/test-inputs.ts` and three fakes import `seed/seed-data`; auth files import `Role` from it.
- `ports.ts` imports `BureauReport` from the engine types; `problem-details.filter` imports `ExternalServiceError`.
- `collections.module` imports `SimulatorsModule`.

## Decisions
- `Role` moves to `shared/roles.ts`. `seed-data.ts` moves to `fixtures` (used by `apps/api` seed and fakes, and by
  `decision` tests as a dev dependency).
- The sample lists stay in their fakes and are served through the ports (ADR-002 R2, R3): `DocumentOcrPort.sampleFiles()`
  and `AppraisalPort.sampleProperties()` in `contracts`. `IntakeController` and `PropertyCatalogController` inject the
  port instead of importing the fake. The HTTP responses stay the same. `base` never imports `fixtures`.
  Both methods are static reads that ignore the outage/timeout toggle, as the endpoints do today; a unit test in each fake
  checks that.
- `BureauReport` moves to `contracts`; the engine imports it from there.
- The money cross-check against the core banking fake moves to `apps/api/src/simulators/fake-core-banking.spec.ts`.
- `SimulatorsModule` becomes `@Global()`; `CollectionsModule` stops importing it.
- `BaseModule` owns the controllers, providers and `TypeOrmModule.forFeature(BASE_ENTITIES)` that `AppModule` lists
  today. `AppModule` keeps Config, TypeORM root, JWT, `SimulatorsModule`, `BaseModule`, guard and filter.
- Simulator entities stay in `apps/api`; `apps/api/src/database/data-source.ts` combines `BASE_ENTITIES` with them.
- Backend packages build with `tsc` (CommonJS, decorators metadata on). Same NestJS, TypeORM and rxjs versions in every
  package so pnpm resolves one copy.
- Jest `moduleNameMapper` maps `@whitebank/(.*)` to `packages/$1/src`.
- `ui` exports components, `api.ts`, `session.tsx`, `format.ts`, `errors.ts`, `types.ts`; Next apps list it in
  `transpilePackages`. Each Next app keeps its own `@/` alias for its local files.
- Backoffice links to admin screens through `NEXT_PUBLIC_ADMIN_URL` (default `http://localhost:3002`), and admin links back
  through `NEXT_PUBLIC_BACKOFFICE_URL`.

## Risks
- Two copies of `@nestjs/common` would break `instanceof HttpException`. Mitigation: identical version ranges, check
  `pnpm why`.
- Stale `dist` during dev. Mitigation: turbo `dev` runs `tsc -w` in packages; API uses `node --watch` on its output.
