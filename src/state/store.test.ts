import { describe, expect, it } from 'vitest';
import { MESSAGES } from '../backend/errors.ts';
import type { FavoriteApi } from '../backend/favorites.ts';
import type { RecipeApi } from '../backend/recipes.ts';
import type { Recipe } from '../core/recipe.ts';
import { createStore } from './store.ts';

const recipe = (id: string): Recipe => ({
  id,
  title: id,
  servings: 4,
  totalMinutes: null,
  category: null,
  ingredients: [],
  instructions: '',
  tags: [],
  source: null,
  image: null,
  createdBy: 'u1',
  createdAt: '2026-12-19T10:00:00Z',
  updatedBy: 'u1',
  updatedAt: '2026-12-19T10:00:00Z',
});

function api(load: () => Promise<Recipe[]>, names = new Map([['u1', 'Testikäyttäjä']])): RecipeApi {
  return {
    loadAll: load,
    loadMemberNames: async () => names,
    insert: async () => recipe('x'),
    updateIfUnchanged: async () => null,
    overwrite: async () => null,
    storedImage: async () => null,
    remove: async () => null,
    restore: async () => undefined,
    removeTag: async () => [],
  };
}

/** Favourites in memory; `hold` makes the next writes wait until `release` is called. */
function favoriteApi(initial: string[] = []) {
  const rows = new Set(initial);
  const calls: string[] = [];
  let failNext = false;
  let held: (() => void)[] | null = null;
  const write = async (call: string, apply: () => void): Promise<void> => {
    calls.push(call);
    if (held) await new Promise<void>((resolve) => held!.push(resolve));
    if (failNext) {
      failNext = false;
      throw new Error('Palvelu ei vastaa.');
    }
    apply();
  };
  const fake: FavoriteApi = {
    load: async () => [...rows],
    add: (id) => write(`add ${id}`, () => rows.add(id)),
    remove: (id) => write(`remove ${id}`, () => rows.delete(id)),
  };
  return {
    fake,
    rows,
    calls,
    failNext: () => (failNext = true),
    hold: () => (held = []),
    /** Lets the waiting writes finish, one at a time in order. */
    async release() {
      const waiting = held ?? [];
      held = null;
      for (const resolve of waiting) resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
    },
  };
}

const storeOf = (recipeApi: RecipeApi, favorites: FavoriteApi = favoriteApi().fake) => createStore(recipeApi, favorites);
const shownFavorites = (store: ReturnType<typeof createStore>): string[] => [...store.state().favorites].sort();

describe('store', () => {
  it('loads recipes and names', async () => {
    const store = storeOf(api(async () => [recipe('a'), recipe('b')]));
    expect(store.state().status).toBe('loading');
    await store.refresh();
    expect(store.state()).toMatchObject({ status: 'ready', error: null, refreshing: false });
    expect([...store.state().recipes.keys()]).toEqual(['a', 'b']);
    expect(store.state().names.get('u1')).toBe('Testikäyttäjä');
  });

  it('keeps the loaded recipes and reports the error when a refresh fails (VR-19)', async () => {
    let fail = false;
    const store = storeOf(api(async () => {
      if (fail) throw new Error('Palvelu ei vastaa.');
      return [recipe('a')];
    }));
    await store.refresh();
    fail = true;
    await store.refresh();
    expect(store.state()).toMatchObject({ status: 'ready', error: 'Palvelu ei vastaa.' });
    expect(store.state().recipes.size).toBe(1);
  });

  it('stays loading with an error when the first load fails, instead of showing an empty list (VR-19)', async () => {
    const store = storeOf(api(async () => {
      throw new Error('Palvelu ei vastaa.');
    }));
    await store.refresh();
    expect(store.state()).toMatchObject({ status: 'loading', error: 'Palvelu ei vastaa.' });
  });

  it('shares one request between concurrent refreshes', async () => {
    let calls = 0;
    const store = storeOf(api(async () => {
      calls += 1;
      return [];
    }));
    await Promise.all([store.refresh(), store.refresh()]);
    expect(calls).toBe(1);
  });

  it('applies a saved or deleted recipe and notifies', async () => {
    const store = storeOf(api(async () => [recipe('a')]));
    await store.refresh();
    let notified = 0;
    store.subscribe(() => (notified += 1));
    store.put(recipe('b'));
    store.delete('a');
    expect([...store.state().recipes.keys()]).toEqual(['b']);
    expect(notified).toBe(2);
  });

  it('applies several changed recipes with one notification (VR-17)', async () => {
    const store = storeOf(api(async () => [recipe('a'), recipe('b'), recipe('c')]));
    await store.refresh();
    let notified = 0;
    store.subscribe(() => (notified += 1));
    store.putAll([{ ...recipe('a'), title: 'A2' }, { ...recipe('c'), title: 'C2' }]);
    expect([...store.state().recipes.values()].map((r) => r.title)).toEqual(['A2', 'b', 'C2']);
    expect(notified).toBe(1);
    store.putAll([]);
    expect(notified).toBe(1);
  });

  it('reports missing rights when the member list comes back empty: RLS hides everything from a non-member (VR-19)', async () => {
    const store = storeOf(api(async () => [], new Map()));
    await store.refresh();
    expect(store.state()).toMatchObject({ status: 'loading', error: MESSAGES.forbidden });
  });

  it('drops the answer of a load that was still running when the user signed out', async () => {
    let finish: (recipes: Recipe[]) => void = () => undefined;
    const store = storeOf(api(() => new Promise((resolve) => (finish = resolve))));
    const pending = store.refresh();
    store.clear();
    finish([recipe('a')]);
    await pending;
    expect(store.state()).toMatchObject({ status: 'loading', error: null });
    expect(store.state().recipes.size).toBe(0);
  });
});

describe('favourites (VR-24)', () => {
  it('loads the favourites with the recipes', async () => {
    const favorites = favoriteApi(['a']);
    const store = storeOf(api(async () => [recipe('a'), recipe('b')]), favorites.fake);
    await store.refresh();
    expect(shownFavorites(store)).toEqual(['a']);
  });

  it('shows a tap at once and stores it', async () => {
    const favorites = favoriteApi();
    const store = storeOf(api(async () => [recipe('a')]), favorites.fake);
    await store.refresh();
    favorites.hold();
    const pending = store.toggleFavorite('a');
    expect(shownFavorites(store)).toEqual(['a']);
    await favorites.release();
    await pending;
    expect([...favorites.rows]).toEqual(['a']);
    await store.toggleFavorite('a');
    expect(shownFavorites(store)).toEqual([]);
    expect(favorites.calls).toEqual(['add a', 'remove a']);
  });

  it('returns the heart and rejects when storing fails', async () => {
    const favorites = favoriteApi(['a']);
    const store = storeOf(api(async () => [recipe('a')]), favorites.fake);
    await store.refresh();
    favorites.failNext();
    let notified = 0;
    store.subscribe(() => (notified += 1));
    await expect(store.toggleFavorite('a')).rejects.toThrow('Palvelu ei vastaa.');
    expect(shownFavorites(store)).toEqual(['a']);
    expect(notified).toBe(2); // shown at once, then returned
  });

  it('stores taps made during a request after it, so the last tap wins', async () => {
    const favorites = favoriteApi();
    const store = storeOf(api(async () => [recipe('a')]), favorites.fake);
    await store.refresh();
    favorites.hold();
    const first = store.toggleFavorite('a');
    const second = store.toggleFavorite('a');
    expect(second).toBe(first);
    expect(shownFavorites(store)).toEqual([]);
    await favorites.release();
    await first;
    expect(favorites.calls).toEqual(['add a', 'remove a']);
    expect([...favorites.rows]).toEqual([]);
    expect(shownFavorites(store)).toEqual([]);
  });

  it('sends no new request when taps made during a request cancel out', async () => {
    const favorites = favoriteApi();
    const store = storeOf(api(async () => [recipe('a')]), favorites.fake);
    await store.refresh();
    favorites.hold();
    const pending = store.toggleFavorite('a');
    store.toggleFavorite('a');
    store.toggleFavorite('a');
    await favorites.release();
    await pending;
    expect(favorites.calls).toEqual(['add a']); // the third tap wanted it again: no remove
    expect(shownFavorites(store)).toEqual(['a']);
  });

  it('keeps a favourite stored while a load was running that read the rows before it', async () => {
    const favorites = favoriteApi();
    let finishLoad: (ids: string[]) => void = () => undefined;
    const slowFavorites: FavoriteApi = { ...favorites.fake, load: () => new Promise((resolve) => (finishLoad = resolve)) };
    const store = storeOf(api(async () => [recipe('a')]), slowFavorites);
    const loading = store.refresh();
    await store.toggleFavorite('a');
    finishLoad([]); // read before the add
    await loading;
    expect(shownFavorites(store)).toEqual(['a']);
  });

  it('keeps a tap that is still being stored when a load finishes', async () => {
    const favorites = favoriteApi();
    const store = storeOf(api(async () => [recipe('a')]), favorites.fake);
    await store.refresh();
    favorites.hold();
    const pending = store.toggleFavorite('a');
    await store.refresh();
    expect(shownFavorites(store)).toEqual(['a']);
    await favorites.release();
    await pending;
  });

  it('forgets the favourites when the user signs out, and drops the answer of a write still running', async () => {
    const favorites = favoriteApi(['b']);
    const store = storeOf(api(async () => [recipe('a'), recipe('b')]), favorites.fake);
    await store.refresh();
    favorites.hold();
    const pending = store.toggleFavorite('a');
    store.clear();
    expect(shownFavorites(store)).toEqual([]);
    await favorites.release();
    await pending;
    expect(shownFavorites(store)).toEqual([]);
  });
});
