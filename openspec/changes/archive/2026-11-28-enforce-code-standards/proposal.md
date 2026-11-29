## Why

ADR-002 R2 sets one-way package dependencies and AGENTS.md says a decision must give the same result when re-run, but
today only review and the pnpm workspace protect those rules. Lint does not stop a deep `@whitebank/x/src` import, a
Next app importing a backend package, or `Date.now()` inside the decision engine. Nothing measures function size or
complexity either (a check on 28 Nov 2026 found 44 functions over complexity 10, worst 99). We want lint to catch these
before review does.

## What Changes

- Package boundaries from ADR-002 R2 become ESLint **errors** through the built-in `no-restricted-imports`, from one
  matrix in `packages/config`. Each package lists the internal packages it may import, subpaths included. The Next
  apps may import `ui` only. `/src` and `/dist` deep imports are blocked, and so are relative imports into
  `apps/`, `packages/` or a sibling workspace's top folders.
- Decision purity becomes ESLint **errors** in `packages/decision` and `packages/shared`: no `@nestjs/*` or `typeorm`
  imports, no `Date.now()`, no `new Date()` with no arguments, no `Math.random()`. `new Date(Date.UTC(...))` stays
  allowed.
- Size and complexity limits become **warnings** in every workspace: `complexity` 10, `max-depth` 4,
  `max-lines-per-function` 80, `max-params` 5. `pnpm lint` stays green. Refactoring the hotspots is left to later
  changes.
- A `node --test` suite in `packages/config` uses ESLint `lintText` to show that each error rule fires, so no bad file
  is ever stored on disk.
- New ADR-004 with numbered rules. ADR-002 gets a dated pointer to it.

## Capabilities

### New Capabilities
- `code-standards`: the lint rules for package boundaries, decision purity and complexity warnings, and how
  `pnpm lint` reports them.

### Modified Capabilities
- None. No runtime or API behaviour changes.

## Impact

- Code: `packages/config/eslint/` (new `boundaries.mjs` and `standards.mjs`, changes to `base.mjs` and `next.mjs`), the
  `eslint.config.mjs` in each workspace (one line naming the package), and the `packages/config` `test` script.
- Dependencies: none added.
- Docs: `docs/adr/004-*`, ADR-002 pointer, AGENTS.md "Where to edit" and the sync table, `docs/design-notes.md`,
  `docs/ai-evidence-log.md`.
- Overlap: `adopt-reference-stack` is still open and also edits `packages/config/eslint/next.mjs` (its task 5.9).
  Whichever change lands second rebases on the other.

## Out of scope

- Refactoring the 44 complexity hotspots, or turning the complexity rules into errors.
- Cycle detection (ADR-002 R4) and graph tools: dependency-cruiser and eslint-plugin-boundaries were not chosen.
- Prettier, pre-commit hooks and GitHub Actions CI.
- Type-aware lint rules.
