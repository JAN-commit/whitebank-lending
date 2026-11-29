import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** polish-ui-production task 8.3: components use the theme tokens in wb.css, never a raw hex color (dark mode). */
const ROOT = join(__dirname, '..');
const RAW_HEX = /(?<![\w&])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/;
function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    if (n === 'node_modules' || n === '.next' || n === 'dist') return [];
    const p = join(dir, n);
    return statSync(p).isDirectory() ? tsxFiles(p) : p.endsWith('.tsx') ? [p] : [];
  });
}

describe('no raw hex colors in this app', () => {
  it.each(tsxFiles(ROOT).map((f) => [f.slice(ROOT.length + 1), f]))('%s uses tokens only', (_rel, file) => {
    const hits = readFileSync(file, 'utf8').split('\n').map((l, i) => [i + 1, l] as const).filter(([, l]) => RAW_HEX.test(l));
    expect(hits.map(([n, l]) => `${n}: ${l.trim()}`)).toEqual([]);
  });
});
