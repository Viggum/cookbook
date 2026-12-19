/**
 * Choices kept on this device (V6, decision 0008): the theme (VR-25), grid or
 * list (VR-03) and the recently viewed recipes (VR-21). Keys start with the
 * app id because all viggum.github.io apps share one origin (TS-07). Nothing
 * here is sent anywhere.
 */
import type { KeyValueStore } from './drafts.ts';

type Store = Pick<KeyValueStore, 'getItem' | 'setItem'>;

export type Theme = 'light' | 'dark' | 'system';
export type ListView = 'grid' | 'list';

export const THEME_KEY = 'cookbook:theme';
export const VIEW_KEY = 'cookbook:view';
export const RECENT_KEY = 'cookbook:recent';

const THEMES: readonly Theme[] = ['light', 'dark', 'system'];
const VIEWS: readonly ListView[] = ['grid', 'list'];

/** VR-25: light unless something else was chosen. */
export const DEFAULT_THEME: Theme = 'light';
/** VR-03: grid unless the list was chosen. */
export const DEFAULT_VIEW: ListView = 'grid';
/** Recently viewed ids kept; more than the home view shows, so a deleted recipe does not shorten it. */
export const RECENT_KEPT = 10;

function read(store: Store, key: string): string | null {
  try {
    return store.getItem(key);
  } catch {
    return null; // storage not available: the defaults
  }
}

/** A failed write (storage full or blocked) only means the choice is not remembered. */
function write(store: Store, key: string, value: string): void {
  try {
    store.setItem(key, value);
  } catch {
    // ignore
  }
}

export function readTheme(store: Store): Theme {
  const value = read(store, THEME_KEY);
  return THEMES.find((theme) => theme === value) ?? DEFAULT_THEME;
}

export function saveTheme(store: Store, theme: Theme): void {
  write(store, THEME_KEY, theme);
}

export function readView(store: Store): ListView {
  const value = read(store, VIEW_KEY);
  return VIEWS.find((view) => view === value) ?? DEFAULT_VIEW;
}

export function saveView(store: Store, view: ListView): void {
  write(store, VIEW_KEY, view);
}

/** The viewed recipe first, without repeats, at most `kept` ids. */
export function pushRecent(ids: readonly string[], id: string, kept = RECENT_KEPT): string[] {
  return [id, ...ids.filter((other) => other !== id)].slice(0, kept);
}

/** VR-21: the recently viewed recipe ids on this device, newest first; anything unreadable counts as none. */
export function readRecent(store: Store): string[] {
  try {
    const value: unknown = JSON.parse(read(store, RECENT_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string').slice(0, RECENT_KEPT) : [];
  } catch {
    return [];
  }
}

export function rememberRecent(store: Store, id: string): void {
  write(store, RECENT_KEY, JSON.stringify(pushRecent(readRecent(store), id)));
}
