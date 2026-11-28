// Lint-enforced code standards (ADR-004): boundaries, purity, complexity warnings.
import { restrictedImports } from './boundaries.mjs';

/** ADR-004 R4: warnings only, so `pnpm lint` stays green. The warnings are the refactor backlog. */
export const complexityWarnings = {
  rules: {
    complexity: ['warn', 10],
    'max-depth': ['warn', 4],
    'max-lines-per-function': ['warn', { max: 80, skipBlankLines: true, skipComments: true }],
    'max-params': ['warn', 5],
  },
};

const PURE = new Set(['decision', 'shared']);
const PURITY_MESSAGE = 'ADR-004 R3: the decision engine must give the same result for the same inputs. Pass the value in instead.';

/** ADR-004 R3 selectors. `new Date(args)` stays allowed. */
export const puritySyntax = [
  'error',
  { selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']", message: PURITY_MESSAGE },
  { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: PURITY_MESSAGE },
  { selector: "CallExpression[callee.object.name='Math'][callee.property.name='random']", message: PURITY_MESSAGE },
];

/**
 * A workspace's full config: its base config plus boundary and purity blocks.
 * @param {import('eslint').Linter.Config[]} baseConfig `base.mjs` or `next.mjs`
 * @param {string} name workspace folder name (a key of ALLOWED)
 */
export function withStandards(baseConfig, name) {
  const pure = PURE.has(name);
  const blocks = [{ rules: { 'no-restricted-imports': restrictedImports(name, { pure }) } }];

  if (pure) {
    // Spec files: not pure (design D2). Decision specs may use fixtures (ADR-002 R4).
    blocks.push({
      files: ['**/*.spec.ts'],
      rules: { 'no-restricted-imports': restrictedImports(name, { allowFixtures: name === 'decision' }) },
    });
    blocks.push({ files: ['src/**/*.ts'], ignores: ['**/*.spec.ts'], rules: { 'no-restricted-syntax': puritySyntax } });
  }
  if (name === 'decision') {
    // Test helper, not a spec file: fixtures allowed, purity kept.
    blocks.push({
      files: ['src/test-inputs.ts'],
      rules: { 'no-restricted-imports': restrictedImports(name, { allowFixtures: true, pure: true }) },
    });
  }
  return [...baseConfig, ...blocks];
}
