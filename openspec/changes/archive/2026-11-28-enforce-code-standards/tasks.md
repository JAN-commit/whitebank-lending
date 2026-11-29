## 1. Interfaces first (D1, D3, D4)

- [x] 1.1 `packages/config/eslint/boundaries.mjs`: export `INTERNAL` (the 11 workspace names other than `config`:
  `shared`, `contracts`, `decision`, `fixtures`, `core`, `base`, `ui`, `api`, `backoffice`, `admin`, `web`), `ALLOWED`
  (the spec matrix keyed by those names, with Next apps allowed `ui` only) and
  `restrictedImports(name, { allowFixtures, pure })`. That function returns the whole `no-restricted-imports` value,
  built from `patterns` with `regex` only, as in design D1: one `^@whitebank/<pkg>(/|$)` per forbidden package (the
  message names ADR-002 R2 and the package), the deep-import regex, both escape regexes, and the `@nestjs`/`typeorm`
  regexes when `pure`. An unknown name throws.
- [x] 1.2 `packages/config/eslint/standards.mjs`: export `complexityWarnings` (`complexity` 10, `max-depth` 4,
  `max-lines-per-function` 80 with blank lines and comments skipped, `max-params` 5, all `warn`) and
  `withStandards(baseConfig, name)`. That function returns `baseConfig` plus the D2 blocks, and each block sets the
  full value from `restrictedImports()`: all files (`pure` for `decision` and `shared`); `**/*.spec.ts` in `decision`
  and `shared` (not `pure`, `allowFixtures` for decision); `src/test-inputs.ts` in `decision` (`pure` and
  `allowFixtures`). For `decision` and `shared` it also adds a `no-restricted-syntax` block (D3 selectors, with a
  message about same inputs giving the same result) with `files: ['src/**/*.ts']` and `ignores: ['**/*.spec.ts']`.
- [x] 1.3 Add `complexityWarnings` to `base.mjs` and `next.mjs`. Add `./eslint/boundaries.mjs` and
  `./eslint/standards.mjs` to `exports` and `files` in `packages/config/package.json`.

## 2. Wire every workspace

- [x] 2.1 Change each of the 11 `eslint.config.mjs` files (not `packages/config`) to
  `export default withStandards(base|next, '<name>')`. `ui`, `backoffice`, `admin` and `web` use `next`, and the others
  use `base`.
- [x] 2.2 `pnpm lint` from the root exits 0. Record the error count (expected 0) and the warning count (expected about
  58 new plus the 3 existing). Fix any real error in a separate commit and note it in the PR. Do not disable it.

## 3. Tests (one per Scenario, D5)

- [x] 3.1 `packages/config` `package.json`: `"test": "node --test \"eslint/*.test.mjs\""`. `packages/config/eslint/standards.test.mjs`
  has a helper `lintAs(workspaceDir, filePath, code)` that uses `new ESLint({ cwd })` and `lintText`, with a 30 s timeout
  for the Next apps.
- [x] 3.2 Boundary tests: "Base imports fixtures" (error, message contains `ADR-002 R2`), "Back office imports a
  backend package" (`@whitebank/base` and `@whitebank/decision` both error), "Forbidden package through a subpath"
  (`@whitebank/ui/format` in base), "Back office imports shared directly", "Decision uses fixtures outside a test"
  (error in `src/engine.ts`, none in `src/engine.spec.ts` or `src/test-inputs.ts`), "Test file in decision keeps the
  other boundaries", "Allowed import passes" (no `no-restricted-imports` in base importing decision and core).
- [x] 3.3 Deep-import tests: "Deep import into a package source folder", "Relative import into a simulator",
  "Relative import into a sibling package", "Relative import inside the workspace passes", "Declared subpath export
  passes" (`@whitebank/ui/format` from `app/x/page.tsx`).
- [x] 3.4 Purity tests: "Engine reads the clock" (`Date.now()` and `new Date()` each error with their line), "Engine
  uses randomness or a framework" (`Math.random()`, `@nestjs/common`), "Date with arguments passes" (money.ts line in
  shared), "Clock outside the pure packages passes" (`new Date()` in base).
- [x] 3.5 Complexity tests: "Complex function only warns" (a generated function with 11 branches gives a `complexity`
  message with severity 1 and no severity-2 message). Matrix test: every folder under `apps/` and `packages/` except
  `config` has an `ALLOWED` row, and `INTERNAL` matches the `name` fields in their `package.json` files.
- [x] 3.6 Scenario "Current code base stays green": covered by `pnpm lint` in 2.2 and 5.1. Record the exit code and
  counts.

## 4. Docs

- [x] 4.1 `docs/adr/004-lint-enforced-code-standards.md` with numbered rules: R1 boundary matrix (points to ADR-002
  R2), R2 deep and escaping imports, R3 purity of `decision` and `shared`, R4 complexity thresholds as warnings with
  the 28 Nov 2026 baseline, R5 new workspace needs an `ALLOWED` row. Options not chosen: eslint-plugin-boundaries,
  dependency-cruiser, error-level complexity, and Next apps importing `shared` directly. Known gaps: `require()` and
  dynamic `import()`, and relative escapes into sibling folders that are not listed (no `rootDir`). Possible false
  positive: an internal folder named like a workspace (`core`, `api`, `ui`) that has a `src`, `lib` or `test` child.
- [x] 4.2 ADR-002: a dated pointer under R2 to ADR-004. AGENTS.md: the "Where to edit" row for `packages/config`
  (lint rules, boundary matrix), and a sync-table row: "Package layout or dependency" also updates `ALLOWED` in
  `boundaries.mjs`.
- [x] 4.3 `docs/design-notes.md`: short section on how boundaries are enforced (pnpm workspace plus lint) and the
  complexity backlog. `docs/ai-evidence-log.md`: new `E<n>` entry (what the AI measured and drafted, what John
  chose, what was verified).

## 5. Verify

- [x] 5.1 `pnpm lint`, `pnpm test` and `pnpm build` all pass from the root. Record the counts. If
  `adopt-reference-stack` has landed, also run `apps/backoffice` `lint.spec.ts`.
- [ ] 5.2 `/spec-review enforce-code-standards`, then `/wb-code-review`, then `/wb-done`.
  Not run as skills before archive (28 Nov 2026). Checked instead: `boundaries.mjs`, `standards.mjs`, ADR-004 and the
  wiring are in place; `packages/config` tests 18/18 and `apps/backoffice/lint.spec.ts` 2/2 pass; `pnpm lint` 0 errors.
