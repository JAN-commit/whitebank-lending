// Tests for openspec/changes/enforce-code-standards (spec: code-standards). One test per Scenario.
// Each test loads the real workspace eslint.config.mjs and lints text with lintText, so no bad file is ever on disk.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { ALLOWED, INTERNAL } from './boundaries.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const NEXT_TIMEOUT = 30_000;
const engines = new Map();

/** Lint `code` as if it were `filePath` inside `workspace` (for example 'packages/base'). */
async function lintAs(workspace, filePath, code) {
  const cwd = join(ROOT, workspace);
  if (!engines.has(cwd)) engines.set(cwd, new ESLint({ cwd }));
  const [result] = await engines.get(cwd).lintText(code, { filePath: join(cwd, filePath) });
  return result.messages;
}

const byRule = (messages, rule) => messages.filter((m) => m.ruleId === rule);
const errors = (messages, rule) => byRule(messages, rule).filter((m) => m.severity === 2);

async function assertImportError(workspace, filePath, specifier, messageIncludes) {
  const messages = await lintAs(workspace, filePath, `import { x } from '${specifier}';\nexport const y = x;\n`);
  const hits = errors(messages, 'no-restricted-imports');
  // One import can break more than one rule (a deep import into a forbidden package gives two errors).
  assert.ok(hits.length >= 1, `${workspace}/${filePath} importing ${specifier} should give a boundary error, got ${JSON.stringify(messages)}`);
  assert.ok(hits.every((m) => m.line === 1));
  if (messageIncludes) assert.ok(hits.some((m) => messageIncludes.test(m.message)), `no message matches ${messageIncludes}`);
}

async function assertNoImportError(workspace, filePath, specifiers) {
  const code = specifiers.map((s, i) => `import { x${i} } from '${s}';`).join('\n') + `\nexport const y = [${specifiers.map((_, i) => `x${i}`).join(', ')}];\n`;
  const messages = await lintAs(workspace, filePath, code);
  assert.deepEqual(errors(messages, 'no-restricted-imports'), [], `${workspace}/${filePath} should allow ${specifiers.join(', ')}`);
}

// Requirement: Package boundaries are lint errors

test('Scenario: Base imports fixtures', async () => {
  await assertImportError('packages/base', 'src/x.ts', '@whitebank/fixtures', /ADR-002 R2.*@whitebank\/fixtures/);
});

test('Scenario: Back office imports a backend package', { timeout: NEXT_TIMEOUT }, async () => {
  await assertImportError('apps/backoffice', 'app/x/page.tsx', '@whitebank/base', /ADR-002 R2/);
  await assertImportError('apps/backoffice', 'app/x/page.tsx', '@whitebank/decision', /ADR-002 R2/);
});

test('Scenario: Forbidden package through a subpath', async () => {
  await assertImportError('packages/base', 'src/x.ts', '@whitebank/ui/format', /ADR-002 R2.*@whitebank\/ui/);
});

test('Scenario: Back office imports shared directly', { timeout: NEXT_TIMEOUT }, async () => {
  await assertImportError('apps/backoffice', 'app/x/page.tsx', '@whitebank/shared', /ADR-002 R2/);
});

test('Scenario: Decision uses fixtures outside a test', async () => {
  await assertImportError('packages/decision', 'src/engine.ts', '@whitebank/fixtures', /ADR-002 R2/);
  await assertNoImportError('packages/decision', 'src/engine.spec.ts', ['@whitebank/fixtures']);
  await assertNoImportError('packages/decision', 'src/test-inputs.ts', ['@whitebank/fixtures']);
});

test('Scenario: Test file in decision keeps the other boundaries', async () => {
  await assertImportError('packages/decision', 'src/engine.spec.ts', '@whitebank/base', /ADR-002 R2/);
  await assertImportError('packages/decision', 'src/engine.spec.ts', '@whitebank/core/src/x', /ADR-004 R2|ADR-002 R2/);
});

test('Scenario: Allowed import passes', async () => {
  await assertNoImportError('packages/base', 'src/x.ts', ['@whitebank/decision', '@whitebank/core']);
});

// Requirement: No deep or escaping imports

test('Scenario: Deep import into a package source folder', async () => {
  await assertImportError('apps/api', 'src/x.ts', '@whitebank/base/src/booking/booking.service', /ADR-004 R2/);
});

test('Scenario: Relative import into a simulator', async () => {
  await assertImportError('packages/base', 'src/x.ts', '../../../apps/api/src/simulators/bureau.fake', /ADR-004 R2/);
});

test('Scenario: Relative import into a sibling package', async () => {
  await assertImportError('packages/decision', 'src/x.ts', '../../base/src/booking/booking.service', /ADR-004 R2/);
});

test('Scenario: Relative import inside the workspace passes', async () => {
  await assertNoImportError('packages/base', 'src/booking/booking.service.ts', ['../decision/decision.service']);
});

test('Scenario: Declared subpath export passes', { timeout: NEXT_TIMEOUT }, async () => {
  await assertNoImportError('apps/backoffice', 'app/x/page.tsx', ['@whitebank/ui/format']);
});

// Requirement: Decision engine and shared stay pure

async function purityErrors(workspace, filePath, code) {
  const messages = await lintAs(workspace, filePath, code);
  return [...errors(messages, 'no-restricted-syntax'), ...errors(messages, 'no-restricted-imports')];
}

test('Scenario: Engine reads the clock', async () => {
  const hits = await purityErrors('packages/decision', 'src/x.ts', 'export const a = Date.now();\nexport const b = new Date();\n');
  assert.deepEqual(hits.map((m) => m.line).sort(), [1, 2]);
  assert.match(hits[0].message, /same result for the same inputs/);
});

test('Scenario: Engine uses randomness or a framework', async () => {
  const random = await purityErrors('packages/decision', 'src/x.ts', 'export const r = Math.random();\n');
  assert.equal(random.length, 1);
  const nest = await purityErrors('packages/decision', 'src/x.ts', "import { Injectable } from '@nestjs/common';\nexport const i = Injectable;\n");
  assert.equal(nest.length, 1);
  assert.match(nest[0].message, /ADR-004 R3/);
  const orm = await purityErrors('packages/shared', 'src/x.ts', "import { Entity } from 'typeorm';\nexport const e = Entity;\n");
  assert.equal(orm.length, 1);
});

test('Scenario: Date with arguments passes', async () => {
  const hits = await purityErrors('packages/shared', 'src/money.ts', 'export const d = (ty: number, tm: number) => new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();\n');
  assert.deepEqual(hits, []);
});

test('Scenario: Clock outside the pure packages passes', async () => {
  const hits = await purityErrors('packages/base', 'src/x.ts', 'export const now = () => new Date();\n');
  assert.deepEqual(hits, []);
});

// Requirement: Size and complexity are warnings

test('Scenario: Complex function only warns', async () => {
  const branches = Array.from({ length: 11 }, (_, i) => `  if (n === ${i}) return ${i};`).join('\n');
  const messages = await lintAs('packages/base', 'src/x.ts', `export function f(n: number): number {\n${branches}\n  return -1;\n}\n`);
  const cx = byRule(messages, 'complexity');
  assert.equal(cx.length, 1);
  assert.equal(cx[0].severity, 1);
  assert.deepEqual(messages.filter((m) => m.severity === 2), []);
});

// Matrix stays in step with the workspaces on disk (ADR-004 R5)

test('Scenario: Every workspace has a row', () => {
  const onDisk = [];
  for (const group of ['apps', 'packages']) {
    for (const dir of readdirSync(join(ROOT, group))) {
      const pkgFile = join(ROOT, group, dir, 'package.json');
      if (!existsSync(pkgFile) || dir === 'config') continue;
      assert.equal(JSON.parse(readFileSync(pkgFile, 'utf8')).name, `@whitebank/${dir}`);
      onDisk.push(dir);
    }
  }
  assert.deepEqual([...INTERNAL].sort(), onDisk.sort());
  assert.deepEqual(Object.keys(ALLOWED).sort(), onDisk.sort());
});
