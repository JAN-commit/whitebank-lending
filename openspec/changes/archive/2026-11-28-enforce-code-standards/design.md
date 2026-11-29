## Context

Every workspace already runs `eslint . && tsc --noEmit` through `turbo lint`. The shared flat configs are
`packages/config/eslint/base.mjs` (Node packages and the API) and `next.mjs` (the three Next apps and `packages/ui`,
ADR-003 R3). Each workspace has a
two-line `eslint.config.mjs` that re-exports one of them. Today the only boundary check is pnpm itself: a workspace
cannot resolve an internal package that it does not list in `package.json`. That stops a missing dependency, but it
does not stop a deep `/src` import, a relative path into another workspace, or a dependency that someone adds to
`package.json` against ADR-002 R2.

Measured on 28 Nov 2026, with no code changed:
- No boundary or deep-import violations. The only clock use in `decision` and `shared` is
  `new Date(Date.UTC(...))` in `shared/src/money.ts`.
- With thresholds 10/4/80/5 there are 44 `complexity`, 10 `max-lines-per-function` and 4 `max-params` hits, and no
  `max-depth` or `max-lines` hits. Worst: `ApplicationForm` 99, `LoanPage` 92, `decide()` 53. JSX `&&` and `?:` raise
  the score of React components.
- `packages/decision/src/test-inputs.ts` imports `@whitebank/fixtures`. Only spec files use it.

## Goals / Non-Goals

**Goals:** turn ADR-002 R2 and the "same inputs, same decision" rule into lint errors; make complexity visible without
blocking work; keep the rule matrix in one file that reads like ADR-002 R2; add no new dependency.

**Non-Goals:** refactoring hotspots, cycle detection, CI, Prettier, type-aware rules.

## Decisions

### D1. Built-in `no-restricted-imports`, one matrix (chosen by John, 28 Nov 2026)
`packages/config/eslint/boundaries.mjs` exports `INTERNAL` (the 11 workspace package names other than
`@whitebank/config`), `ALLOWED`, a map from workspace name to the internal packages it may import (the spec table),
and `restrictedImports(name, { allowFixtures, pure })`. That function returns the whole `no-restricted-imports` value.
It uses `patterns` only, not `paths`, because `paths` matches only the exact module name and misses
`@whitebank/ui/format`. The value has:
- one `regex` per forbidden package, `^@whitebank/<pkg>(/|$)`, with a message naming ADR-002 R2. Self and allowed
  packages are left out;
- deep imports, `^@whitebank/[^/]+/(src|dist)(/|$)`;
- escaping relative imports, `^(\.\./)+(apps|packages)/` and
  `^(\.\./)+(<workspace folder names>)/(src|dist|app|components|lib|test)(/|$)`. The second one catches sibling
  escapes such as `../../base/src/x`. A grep on 28 Nov 2026 found no current import that matches it;
- when `pure`, `^@nestjs/` and `^typeorm(/|$)`.
Each workspace config passes its own name: `export default withStandards(base, 'base')`. The forbidden list is worked
out from `ALLOWED`. A unit test checks that every workspace under `apps/` and `packages/` has a row, and that `INTERNAL`
matches the package names on disk.
- Next apps get `ui` only, not `shared` (chosen by John, 28 Nov 2026, after the proposal-verifier asked). This matches
  ADR-002 R2 exactly. No app imports `shared` today.
- Not chosen: `eslint-plugin-boundaries`. Its element-type matrix mirrors R2 well, but it is one more dependency
  and one more concept to explain, for nine rows.
- Not chosen: `dependency-cruiser`. It also catches cycles (R4) and can draw the graph, but it is a separate tool with a
  separate command and config. It can be added later if cycles become a real risk.

### D2. Test files get a rebuilt value, never a partial one
In flat config, a later block that sets `no-restricted-imports` replaces the whole value. So every override block calls
`restrictedImports()` again with different options, and never writes a partial list:
- the main block for all files: `pure` for `decision` and `shared`;
- `**/*.spec.ts` in `decision` and `shared`: `allowFixtures` (decision only), not `pure`. Specs keep every other
  boundary;
- `src/test-inputs.ts` in `decision`: `allowFixtures` and `pure`. It is a test helper, but it is not a spec file, so
  the purity rules still apply.
This is the ADR-002 R4 dev-dependency rule. The Scenario "Test file in decision keeps the other boundaries" tests it.

### D3. Purity with `no-restricted-syntax` selectors
`standards.mjs` exports `purity`. Its block covers `src/**/*.ts` and ignores `**/*.spec.ts`, and it is applied only for
`decision` and `shared`. Selectors:
`CallExpression[callee.object.name='Date'][callee.property.name='now']`,
`NewExpression[callee.name='Date'][arguments.length=0]`,
`CallExpression[callee.object.name='Math'][callee.property.name='random']`.
The `@nestjs/*` and `typeorm` patterns live in the same `no-restricted-imports` value (the `pure` option, D1/D2),
so they cover non-test source only, as the spec says.

### D4. Complexity as warnings everywhere (chosen by John)
`standards.mjs` exports `complexityWarnings`: `complexity` 10, `max-depth` 4, `max-lines-per-function` 80 (blank lines
and comments skipped), `max-params` 5. It goes in both `base.mjs` and `next.mjs`. No `--max-warnings`, so lint stays
green. The 58 warnings become the list of hotspots that later refactor changes work through.
- Not chosen: errors on the backend now. That would mean refactoring `decide()` and `review.service` inside a tooling
  change.
- Not chosen: errors with inline disables. 44 `eslint-disable` comments read as debt hidden from view.

### D5. Tests via `node --test` and `lintText`
`packages/config/eslint/standards.test.mjs` creates `new ESLint({ cwd: <workspace dir> })` so that it loads the real
workspace config, and calls `lintText(code, { filePath })` with a path that does not exist. Same approach as
`adopt-reference-stack` task 5.10. Nothing bad is written to disk. `packages/config` gets `"test": "node --test
\"eslint/*.test.mjs\""` (a folder argument fails on Node 22, found during apply), so `pnpm test` runs it. Each Scenario gets one case.

### D6. ADR-004
The rules go in a new ADR-004, because ADR-003 (`docs/adr/003-reference-stack.md`) is already taken. ADR-002 gets a dated pointer:
"R2 is enforced by lint, see ADR-004".

## Risks / Trade-offs

- [Core `no-restricted-imports` ignores `require()` and dynamic `import()`] -> The code base uses ES imports only.
  The ADR notes this gap.
- [Escape regex is name-based, not path-resolved] -> It catches `../` into `apps/`, `packages/` or a sibling's top
  folder. A relative import into a sibling folder that is not listed could still slip through. tsc does not catch it
  either, because no package sets `rootDir`. ADR-004 records this, and setting `rootDir` is a possible later step.
- [Both lint test suites load real workspace configs] -> Whichever of this change and `adopt-reference-stack` lands
  second re-runs both suites (`packages/config` and `apps/backoffice/lint.spec.ts`).
- [Matrix drift when a package is added] -> The unit test fails if a workspace has no row.
- [Merge conflict with `adopt-reference-stack` in `next.mjs`] -> The edits sit in separate blocks, and whichever change
  lands second rebases on the other.
- [58 warnings are noise] -> They are the backlog on purpose. Refactor changes reduce them, and turning the rules into
  errors is a later decision.
- [JSX inflates complexity] -> Accepted for now. A per-folder threshold can be set later if the warnings stop being
  useful.

## Migration Plan

Lint-only. Rollback is reverting the config files. No data or runtime change.

## Open Questions

None. The three choices were made by John on 28 Nov 2026.
