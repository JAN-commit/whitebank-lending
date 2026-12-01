/**
 * Light and dark theme (spec ui-theme, polish-ui-production D5). Pure helpers, unit tested in theme.spec.ts.
 * The theme is `data-theme` on <html>; without a stored choice the page is light, whatever the device asks.
 * Storage can be blocked (private windows, strict settings), so every read and write is wrapped and never throws.
 */
export type Theme = 'light' | 'dark';

/** The one browser storage key for the user's choice. Holds only "light" or "dark", nothing personal. */
export const THEME_KEY = 'wb-theme';

const isTheme = (v: unknown): v is Theme => v === 'light' || v === 'dark';

/** The theme to show: a valid stored choice wins, otherwise light (the device setting is not used). Any other stored value is ignored. */
export function resolveTheme(stored: unknown): Theme {
  return isTheme(stored) ? stored : 'light';
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;
const defaultStorage = (): StorageLike | null => (typeof window === 'undefined' ? null : window.localStorage);

/** The stored choice, or null when there is none, it is not a theme, or storage is blocked. */
export function readStoredTheme(storage: () => StorageLike | null = defaultStorage): Theme | null {
  try {
    const v = storage()?.getItem(THEME_KEY);
    return isTheme(v) ? v : null;
  } catch {
    return null;
  }
}

/** Remembers the choice. Returns false when storage refused it; the page still switches (spec "Storage blocked"). */
export function storeTheme(theme: Theme, storage: () => StorageLike | null = defaultStorage): boolean {
  try {
    const s = storage();
    if (!s) return false;
    s.setItem(THEME_KEY, theme);
    return true;
  } catch {
    return false;
  }
}

/** Applies a theme to the page at once. */
export function applyTheme(theme: Theme) {
  if (typeof document !== 'undefined') document.documentElement.dataset.theme = theme;
}

/** The theme the page shows right now: the `data-theme` attribute, or light when it is not set. */
export function currentTheme(): Theme {
  if (typeof document === 'undefined') return 'light';
  return resolveTheme(document.documentElement.dataset.theme);
}

/**
 * Inline script for <head>: sets `data-theme` from a stored choice before the first paint, so a reload never flashes
 * the other theme. With no stored choice it does nothing and the page stays light.
 */
export const THEME_HEAD_SCRIPT = `try{var t=localStorage.getItem('${THEME_KEY}');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`;
