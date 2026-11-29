import { describe, expect, it } from 'vitest';
import { readStoredTheme, resolveTheme, storeTheme, THEME_KEY } from './theme';

/** Spec ui-theme (polish-ui-production). */
const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};
const blocked = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('SecurityError'); } };

describe('which theme a screen uses', () => {
  it('Scenario "Device in dark mode": no stored choice follows the device', () => {
    expect(resolveTheme(null, true)).toBe('dark');
    expect(resolveTheme(null, false)).toBe('light');
  });
  it('Scenario "Stored choice wins": a stored Light beats a dark device', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
  it('Scenario "Unknown stored value": "purple" is ignored and the device decides', () => {
    expect(resolveTheme('purple', false)).toBe('light');
    const s = memory(); s.m.set(THEME_KEY, 'purple');
    expect(readStoredTheme(() => s)).toBeNull();
  });
});

describe('remembering the choice', () => {
  it('stores and reads back the choice under one key', () => {
    const s = memory();
    expect(storeTheme('dark', () => s)).toBe(true);
    expect(s.m.get(THEME_KEY)).toBe('dark');
    expect(readStoredTheme(() => s)).toBe('dark');
  });
  it('Scenario "Storage blocked": reading and writing never throw', () => {
    expect(() => storeTheme('dark', () => blocked)).not.toThrow();
    expect(storeTheme('dark', () => blocked)).toBe(false);
    expect(readStoredTheme(() => blocked)).toBeNull();
    expect(storeTheme('dark', () => null)).toBe(false);
  });
});
