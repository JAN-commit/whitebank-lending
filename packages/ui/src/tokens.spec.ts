import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Spec ui-theme "Readable in both themes" (polish-ui-production D2, D3) and the no-raw-hex rule (task 8.3).
 * Reads the light and dark token blocks of wb.css and checks the WCAG contrast of every pair the screens use.
 */
const css = readFileSync(join(__dirname, 'wb.css'), 'utf8');

function block(selector: RegExp): Record<string, string> {
  const m = selector.exec(css);
  if (!m) throw new Error(`token block not found: ${selector}`);
  const start = css.indexOf('{', m.index) + 1;
  const body = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries([...body.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{6})\b/g)].map((x) => [x[1], x[2]]));
}
const light = block(/:root\s*\{/);
const dark = block(/:root\[data-theme=["']?dark["']?\][^{]*\{/);

/** Every stylesheet the apps load: the shared one and each app's entry (they import wb.css). */
const STYLESHEETS = ['wb.css', '../../../apps/backoffice/app/globals.css', '../../../apps/web/app/globals.css'];

describe('Scenario "Light by default": no stylesheet turns dark from the device setting', () => {
  it('the dark tokens exist for the toggle', () => expect(Object.keys(dark).length).toBeGreaterThan(10));
  it.each(STYLESHEETS)('%s has no prefers-color-scheme media query', (rel) => {
    expect(readFileSync(join(__dirname, rel), 'utf8')).not.toMatch(/@media[^{]*prefers-color-scheme/);
  });
});

const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const TEXT = ['--text-strong', '--text', '--muted', '--accent-text'];
const BACKGROUNDS = ['--page', '--surface', '--sunken'];
const TONES = ['gray', 'blue', 'amber', 'green', 'red', 'violet'];

describe.each([['light', light], ['dark', dark]] as const)('Scenario "Token contrast" (%s)', (_name, t) => {
  const get = (k: string) => { expect(t[k], `${k} is defined as a 6-digit hex`).toMatch(/^#[0-9a-fA-F]{6}$/); return t[k]; };
  it.each(TEXT.flatMap((f) => BACKGROUNDS.map((b) => [f, b])))('%s on %s is at least 4.5:1', (f, b) => {
    expect(ratio(get(f), get(b))).toBeGreaterThanOrEqual(4.5);
  });
  it('text on the accent button is at least 4.5:1', () => expect(ratio(get('--on-accent'), get('--accent'))).toBeGreaterThanOrEqual(4.5));
  it.each(['--page', '--surface', '--sunken'])('control outline and focus on %s are at least 3:1', (b) => {
    expect(ratio(get('--border-ctl'), get(b))).toBeGreaterThanOrEqual(3);
    expect(ratio(get('--accent'), get(b))).toBeGreaterThanOrEqual(3);
  });
  it.each(TONES)('status badge "%s" text on its fill is at least 4.5:1', (tone) => {
    expect(ratio(get(`--tone-${tone}-fg`), get(`--tone-${tone}-bg`))).toBeGreaterThanOrEqual(4.5);
  });
});

/** Every .tsx under a folder, skipping build output. */
export function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    if (n === 'node_modules' || n === '.next' || n === 'dist') return [];
    const p = join(dir, n);
    return statSync(p).isDirectory() ? tsxFiles(p) : p.endsWith('.tsx') ? [p] : [];
  });
}
/** A hex color literal (3, 4, 6 or 8 digits), not an HTML entity or an anchor like "#main". */
export const RAW_HEX = /(?<![\w&])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/;

describe('no raw hex colors in components (task 8.3)', () => {
  it.each(tsxFiles(__dirname).map((f) => [f.slice(__dirname.length + 1), f]))('%s uses tokens only', (_rel, file) => {
    const hits = readFileSync(file, 'utf8').split('\n').map((l, i) => [i + 1, l] as const).filter(([, l]) => RAW_HEX.test(l));
    expect(hits.map(([n, l]) => `${n}: ${l.trim()}`)).toEqual([]);
  });
});
