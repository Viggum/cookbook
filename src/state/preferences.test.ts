import { describe, expect, it } from 'vitest';
import { APP_ID } from '../app-id.ts';
import {
  pushRecent,
  readRecent,
  readTheme,
  readView,
  RECENT_KEPT,
  RECENT_KEY,
  rememberRecent,
  saveTheme,
  saveView,
  THEME_KEY,
  VIEW_KEY,
} from './preferences.ts';

function memoryStore(failing = false) {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => {
      if (failing) throw new DOMException('blocked', 'SecurityError');
      return data.get(key) ?? null;
    },
    setItem: (key: string, value: string) => {
      if (failing) throw new DOMException('full', 'QuotaExceededError');
      data.set(key, value);
    },
  };
}

it('keys start with the app id (TS-07)', () => {
  for (const key of [THEME_KEY, VIEW_KEY, RECENT_KEY]) expect(key.startsWith(`${APP_ID}:`)).toBe(true);
});

describe('theme (VR-25)', () => {
  it('is light until something else is chosen', () => {
    expect(readTheme(memoryStore())).toBe('light');
  });

  it('remembers the choice', () => {
    const store = memoryStore();
    for (const theme of ['dark', 'system', 'light'] as const) {
      saveTheme(store, theme);
      expect(readTheme(store)).toBe(theme);
    }
  });

  it('reads an unknown value as light', () => {
    const store = memoryStore();
    store.data.set(THEME_KEY, 'sepia');
    expect(readTheme(store)).toBe('light');
  });

  it('falls back to light when storage fails, and saving does not throw', () => {
    const store = memoryStore(true);
    expect(() => saveTheme(store, 'dark')).not.toThrow();
    expect(readTheme(store)).toBe('light');
  });
});

describe('grid or list (VR-03)', () => {
  it('is a grid until the list is chosen, and remembers the choice', () => {
    const store = memoryStore();
    expect(readView(store)).toBe('grid');
    saveView(store, 'list');
    expect(readView(store)).toBe('list');
    store.data.set(VIEW_KEY, 'cards');
    expect(readView(store)).toBe('grid');
  });
});

describe('recently viewed (VR-21)', () => {
  it('puts the viewed recipe first without repeats', () => {
    expect(pushRecent(['a', 'b', 'c'], 'b')).toEqual(['b', 'a', 'c']);
    expect(pushRecent([], 'a')).toEqual(['a']);
  });

  it('keeps at most RECENT_KEPT ids', () => {
    const ids = Array.from({ length: RECENT_KEPT }, (_, i) => `id${i}`);
    const next = pushRecent(ids, 'new');
    expect(next).toHaveLength(RECENT_KEPT);
    expect(next[0]).toBe('new');
    expect(next).not.toContain(`id${RECENT_KEPT - 1}`);
  });

  it('remembers on the device, newest first', () => {
    const store = memoryStore();
    rememberRecent(store, 'a');
    rememberRecent(store, 'b');
    rememberRecent(store, 'a');
    expect(readRecent(store)).toEqual(['a', 'b']);
  });

  it.each(['not json', '{"a":1}', '[1, null, "x"]'])('reads %s without failing', (stored) => {
    const store = memoryStore();
    store.data.set(RECENT_KEY, stored);
    expect(readRecent(store)).toEqual(stored.startsWith('[') ? ['x'] : []);
  });

  it('works without storage', () => {
    const store = memoryStore(true);
    expect(() => rememberRecent(store, 'a')).not.toThrow();
    expect(readRecent(store)).toEqual([]);
  });
});
