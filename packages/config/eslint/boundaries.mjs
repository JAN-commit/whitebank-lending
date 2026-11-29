// Package boundary matrix (ADR-002 R2, ADR-004 R1 to R3).
// One row per workspace: the internal packages it may import. Everything else internal is a lint error.

/** Every workspace except `config`, by folder name. The package name is `@whitebank/<name>`. */
export const INTERNAL = ['shared', 'contracts', 'decision', 'fixtures', 'core', 'base', 'ui', 'api', 'backoffice', 'admin', 'web'];

/** ADR-002 R2. Next apps reach `shared` only through `ui` (John, 28 Nov 2026). */
export const ALLOWED = {
  shared: [],
  contracts: ['shared'],
  decision: ['shared', 'contracts'],
  fixtures: ['shared', 'contracts'],
  core: ['shared', 'contracts'],
  base: ['shared', 'contracts', 'decision', 'core'],
  ui: ['shared'],
  api: ['shared', 'contracts', 'decision', 'fixtures', 'core', 'base'],
  backoffice: ['ui'],
  admin: ['ui'],
  web: ['ui'],
};

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The whole `no-restricted-imports` value for one workspace.
 * Flat config replaces the value per block, so every block must call this, never write a partial list (design D2).
 * @param {string} name workspace folder name
 * @param {{ allowFixtures?: boolean, pure?: boolean }} [opts]
 */
export function restrictedImports(name, { allowFixtures = false, pure = false } = {}) {
  const allowed = ALLOWED[name];
  if (!allowed) throw new Error(`No ADR-002 boundary row for workspace "${name}". Add it to ALLOWED in boundaries.mjs.`);
  const ok = new Set([name, ...allowed, ...(allowFixtures ? ['fixtures'] : [])]);

  const patterns = INTERNAL.filter((pkg) => !ok.has(pkg)).map((pkg) => ({
    regex: `^@whitebank/${escape(pkg)}(/|$)`,
    message: `ADR-002 R2: ${name} may not import @whitebank/${pkg}. Allowed: ${allowed.join(', ') || 'none'}.`,
  }));

  patterns.push(
    {
      regex: '^@whitebank/[^/]+/(src|dist)(/|$)',
      message: 'ADR-004 R2: import the package entry or a declared subpath export, never its src or dist folder.',
    },
    {
      regex: '^(\\.\\./)+(apps|packages)/',
      message: 'ADR-004 R2: a relative import may not leave its workspace. Import the package instead.',
    },
    {
      regex: `^(\\.\\./)+(${INTERNAL.map(escape).join('|')})/(src|dist|app|components|lib|test)(/|$)`,
      message: 'ADR-004 R2: a relative import may not reach into a sibling workspace. Import the package instead.',
    },
  );

  if (pure) {
    patterns.push(
      { regex: '^@nestjs/', message: 'ADR-004 R3: decision and shared stay framework-free (same inputs, same result).' },
      { regex: '^typeorm(/|$)', message: 'ADR-004 R3: decision and shared stay framework-free (same inputs, same result).' },
    );
  }

  return ['error', { patterns }];
}
