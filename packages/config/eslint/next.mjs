// Shared ESLint 9 flat config for the Next.js apps (ADR-002 R2, ADR-003).
// `files` globs resolve from the folder of the config that runs, which for an app is the app folder (design D1).
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import { ignores } from './base.mjs';
import { complexityWarnings } from './standards.mjs';

export default [
  ignores,
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
    },
  },
  complexityWarnings,
  {
    // Staff screens build controls from the `@whitebank/ui/ui` facade only (spec staff-form-validation, ADR-003 R5).
    files: ['app/**/*.tsx', 'components/**/*.tsx'],
    rules: {
      'react/forbid-elements': ['error', {
        forbid: ['button', 'input', 'select', 'textarea'].map((element) => ({
          element,
          message: `use the ${element === 'button' ? 'Button' : element === 'input' ? 'Input or Checkbox' : element === 'select' ? 'Select' : 'Textarea'} control from @whitebank/ui/ui instead (ADR-003 R5)`,
        })),
      }],
    },
  },
];
