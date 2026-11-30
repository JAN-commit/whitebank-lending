# ADR-004: Lint-enforced code standards

Status: Accepted, 28 Nov 2026. Decisions by John on 28 Nov 2026. Change: `openspec/changes/archive/2026-11-29-enforce-code-standards/`.

## Context
ADR-002 R2 sets one-way package dependencies, and AGENTS.md says a decision must give the same result when re-run.
Before this ADR only review and the pnpm workspace protected those rules. pnpm stops an import of a package that is not
listed in `package.json`. It does not stop a deep `/src` import, a relative path into another workspace, a dependency
added against R2, or `Date.now()` inside the decision engine. Nothing measured function size either. A check on 28 Nov
2026 found 44 functions over complexity 10 alone (worst: `ApplicationForm` 99, `LoanPage` 92, `decide()` 53) and no boundary
violations.

## Decision
- **R1.** Boundaries are lint errors. `packages/config/eslint/boundaries.mjs` holds `ALLOWED`, one row per workspace,
  mirroring ADR-002 R2. Every other internal package, subpaths included, is a `no-restricted-imports` error whose
  message names ADR-002 R2. The Next apps (`backoffice`, `web`; `admin` was removed on 29 Nov 2026, ADR-002 amendment) may import `ui` only. They reach `shared`
  through `ui` (John, 28 Nov 2026). `decision` may import `fixtures` in `*.spec.ts` and `src/test-inputs.ts` only
  (ADR-002 R4).
- **R2.** No deep or escaping imports: `@whitebank/<pkg>/src|dist/...` is an error. So is a relative import that climbs
  into `apps/` or `packages/`, or into a sibling workspace's `src`, `dist`, `app`, `components`, `lib` or `test` folder.
  Declared subpath exports (for example `@whitebank/ui/format`) are fine.
- **R3.** `decision` and `shared` stay pure in non-test source: no `@nestjs/*` or `typeorm` import, no `Date.now()`, no
  `new Date()` without arguments, no `Math.random()`. `new Date(Date.UTC(...))` is fine. The clock and other inputs
  are passed in by the caller.
- **R4.** Size and complexity are warnings in every workspace: `complexity` 10, `max-depth` 4, `max-lines-per-function`
  80 (blank lines and comments not counted), `max-params` 5. `pnpm lint` does not fail on them. The 58 warnings at
  adoption (all four rules) are the refactor backlog. Each refactor is its own small change, and turning them into errors is a later
  decision.
- **R5.** Every workspace config is `withStandards(base|next, '<name>')`. A new workspace needs an `ALLOWED` row. A
  test in `packages/config/eslint/standards.test.mjs` fails until the row exists. In flat config every override block
  rebuilds the whole `no-restricted-imports` value through `restrictedImports()` and never writes a partial list.

## Alternatives not chosen
- `eslint-plugin-boundaries`: its element matrix mirrors R2 well, but it adds a dependency and a concept for nine rows.
- `dependency-cruiser`: it also catches cycles (ADR-002 R4) and draws the graph, but it is a separate tool and command.
  It can be added if cycles become a real risk.
- Complexity as errors now, either with a backend refactor in the same change or with 44 inline disables. That is too
  much work, or debt hidden from view, for a tooling change.
- Next apps importing `shared` directly. Not needed today, and it would widen ADR-002 R2.

## Consequences
- Easier: a boundary or purity break fails `pnpm lint` and names the rule, before review.
- Easier: complexity hotspots are listed on every lint run.
- Known gaps: core `no-restricted-imports` does not see `require()` or dynamic `import()`, and the code uses neither.
  The escape regex is name-based. It can miss a relative import into an unlisted sibling folder, because no package
  sets `rootDir`. It can also wrongly flag an internal folder named like a workspace (`core`, `api`, `ui`) that has a
  `src`, `lib` or `test` child. Nothing matches today.
- Harder: size and complexity warnings stay in lint output until the backlog shrinks (58 at adoption; the count moves
  with each change).
