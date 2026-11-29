# code-standards Specification

## Purpose

`pnpm lint` enforces the package rules of ADR-002 R2 and ADR-004: each workspace imports only the packages its
boundary matrix row allows, never another package's source folder; the decision engine and `shared` stay pure (no
clock, randomness or framework), so the same inputs give the same decision; and complexity and function size are
reported as warnings. Code: `packages/config/eslint/boundaries.mjs`, `packages/config/eslint/standards.mjs`.

## Requirements

### Requirement: Boundary matrix follows ADR-002 R2
The boundary matrix SHALL give each workspace except `config` one row of allowed internal imports: shared none;
contracts, fixtures and core: shared, contracts; decision: shared, contracts (fixtures in test files only); base:
shared, contracts, decision, core; ui: shared; api: all but ui; backoffice and web: ui only.

#### Scenario: Every workspace has a row
- **GIVEN** the workspaces under `apps/` and `packages/`
- **WHEN** the config tests run
- **THEN** each one except `config` has a matrix row, and the internal list matches the `package.json` names

### Requirement: Package boundaries are lint errors
`pnpm lint` SHALL fail when a file imports an internal `@whitebank/*` package, or any subpath of one, outside its
workspace's matrix row. The error message MUST name ADR-002 R2 and the forbidden package. A workspace importing itself
or an allowed package MUST NOT get a boundary error.

#### Scenario: Base imports fixtures
- **GIVEN** a source file in `packages/base/src`
- **WHEN** it imports `@whitebank/fixtures` and lint runs
- **THEN** lint reports a `no-restricted-imports` error on that line, and the message names ADR-002 R2

#### Scenario: Back office imports a backend package
- **GIVEN** a page in `apps/backoffice/app`
- **WHEN** it imports `@whitebank/base` or `@whitebank/decision`
- **THEN** lint reports a `no-restricted-imports` error

#### Scenario: Forbidden package through a subpath
- **GIVEN** a source file in `packages/base/src`
- **WHEN** it imports `@whitebank/ui/format`
- **THEN** lint reports a `no-restricted-imports` error

#### Scenario: Back office imports shared directly
- **GIVEN** a page in `apps/backoffice/app`
- **WHEN** it imports `@whitebank/shared`
- **THEN** lint reports a `no-restricted-imports` error

#### Scenario: Decision uses fixtures outside a test
- **GIVEN** `packages/decision/src/engine.ts`
- **WHEN** it imports `@whitebank/fixtures`
- **THEN** lint reports an error, and the same import in `packages/decision/src/engine.spec.ts` or
  `packages/decision/src/test-inputs.ts` gives no boundary error

#### Scenario: Test file in decision keeps the other boundaries
- **GIVEN** `packages/decision/src/engine.spec.ts`
- **WHEN** it imports `@whitebank/base` or `@whitebank/core/src/x`
- **THEN** lint reports a `no-restricted-imports` error

#### Scenario: Allowed import passes
- **GIVEN** a source file in `packages/base/src`
- **WHEN** it imports `@whitebank/decision` and `@whitebank/core`
- **THEN** lint reports no boundary error

### Requirement: No deep imports
`pnpm lint` SHALL fail on an import of `@whitebank/<pkg>/src/...` or `@whitebank/<pkg>/dist/...`. Subpath exports that
an allowed package declares in `package.json` (for example `@whitebank/ui/format` from a Next app) MUST stay allowed.

#### Scenario: Deep import into a package source folder
- **GIVEN** a source file in `apps/api/src`
- **WHEN** it imports `@whitebank/base/src/booking/booking.service`
- **THEN** lint reports a `no-restricted-imports` error

#### Scenario: Declared subpath export passes
- **GIVEN** a page in `apps/backoffice/app`
- **WHEN** it imports `@whitebank/ui/format`
- **THEN** lint reports no boundary error

### Requirement: No escaping relative imports
`pnpm lint` SHALL fail on a relative import made of `../` segments followed by `apps/` or `packages/`, or followed by
a workspace folder name and one of `src`, `dist`, `app`, `components`, `lib` or `test` (as in `../../base/src/x`).
Relative imports inside one workspace MUST stay allowed.

#### Scenario: Relative import into a simulator
- **GIVEN** a source file in `packages/base/src`
- **WHEN** it imports `../../../apps/api/src/simulators/bureau.fake`
- **THEN** lint reports a `no-restricted-imports` error

#### Scenario: Relative import into a sibling package
- **GIVEN** a source file in `packages/decision/src`
- **WHEN** it imports `../../base/src/booking/booking.service`
- **THEN** lint reports a `no-restricted-imports` error

#### Scenario: Relative import inside the workspace passes
- **GIVEN** `packages/base/src/booking/booking.service.ts`
- **WHEN** it imports `../decision/decision.service`
- **THEN** lint reports no boundary error

### Requirement: Decision engine and shared stay pure
In non-test source files of `packages/decision` and `packages/shared` (files ending in `.spec.ts` are test files;
`packages/decision/src/test-inputs.ts` is not), `pnpm lint` SHALL fail on an import of
`@nestjs/*` or `typeorm`, a call to `Date.now()`, `new Date()` with no arguments, and a call to `Math.random()`. The
message MUST say the engine has to give the same result for the same inputs. `new Date(...)` with arguments MUST stay
allowed. Other packages MUST NOT get these errors.

#### Scenario: Engine reads the clock
- **GIVEN** a source file in `packages/decision/src`
- **WHEN** it calls `Date.now()` or `new Date()` with no arguments
- **THEN** lint reports a `no-restricted-syntax` error on that line

#### Scenario: Engine uses randomness or a framework
- **GIVEN** a source file in `packages/decision/src`
- **WHEN** it calls `Math.random()` or imports `@nestjs/common`
- **THEN** lint reports an error

#### Scenario: Date with arguments passes
- **GIVEN** `packages/shared/src/money.ts`
- **WHEN** it builds `new Date(Date.UTC(ty, tm + 1, 0))`
- **THEN** lint reports no purity error

#### Scenario: Clock outside the pure packages passes
- **GIVEN** a source file in `packages/base/src`
- **WHEN** it calls `new Date()`
- **THEN** lint reports no purity error

### Requirement: Size and complexity are warnings
Every workspace SHALL warn (not fail) when a function is over cyclomatic complexity 10, nests blocks deeper than 4,
has more than 80 lines (blank lines and comments not counted), or takes more than 5 parameters. `pnpm lint` MUST exit 0
when only these warnings are present.

#### Scenario: Complex function only warns
- **GIVEN** a function with complexity 11 in `packages/base/src`
- **WHEN** lint runs
- **THEN** it reports a `complexity` warning and no error

#### Scenario: Current code base stays green
- **GIVEN** the code base at the time this change lands
- **WHEN** `pnpm lint` runs from the repo root
- **THEN** it exits 0 with no errors
