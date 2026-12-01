import { describe, expect, it } from 'vitest';
import { readStoredTheme, resolveTheme, storeTheme, THEME_KEY } from './theme';

/** Spec ui-theme (polish-ui-production). */
const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};
const blocked = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('SecurityError'); } };

describe('which theme a screen uses', () => {
  it('Scenario "Light by default": no stored choice is light, whatever the device asks', () => {
    expect(resolveTheme(null)).toBe('light');
    expect(resolveTheme(undefined)).toBe('light');
  });
  it('Scenario "Stored choice wins": a stored Dark is used', () => {
    expect(resolveTheme('dark')).toBe('dark');
    expect(resolveTheme('light')).toBe('light');
  });
  it('Scenario "Unknown stored value": "purple" is ignored and the page is light', () => {
    expect(resolveTheme('purple')).toBe('light');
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
