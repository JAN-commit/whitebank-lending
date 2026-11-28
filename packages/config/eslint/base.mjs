// Shared ESLint 9 flat config for Node packages and the API (ADR-002 R2, ADR-003).
// Not type-aware on purpose: fast enough to run in every workspace on every lint (design D1).
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { complexityWarnings } from './standards.mjs';

/** Build and tool output is never linted: `turbo lint` runs after `^build`. */
export const ignores = {
  ignores: ['dist/**', 'coverage/**', '.next/**', '.turbo/**', 'next-env.d.ts', '**/*.tsbuildinfo'],
};

export default [
  ignores,
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node, ...globals.jest } },
    rules: {
      // Unused args and vars are allowed when prefixed with "_" (Nest handlers, destructuring).
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
    },
  },
  complexityWarnings,
];
