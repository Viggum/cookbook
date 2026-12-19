import { describe, expect, it } from 'vitest';
import { MESSAGES } from '../backend/errors.ts';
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
  };
}

describe('store', () => {
  it('loads recipes and names', async () => {
    const store = createStore(api(async () => [recipe('a'), recipe('b')]));
    expect(store.state().status).toBe('loading');
    await store.refresh();
    expect(store.state()).toMatchObject({ status: 'ready', error: null, refreshing: false });
    expect([...store.state().recipes.keys()]).toEqual(['a', 'b']);
    expect(store.state().names.get('u1')).toBe('Testikäyttäjä');
  });

  it('keeps the loaded recipes and reports the error when a refresh fails (VR-19)', async () => {
    let fail = false;
    const store = createStore(api(async () => {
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
    const store = createStore(api(async () => {
      throw new Error('Palvelu ei vastaa.');
    }));
    await store.refresh();
    expect(store.state()).toMatchObject({ status: 'loading', error: 'Palvelu ei vastaa.' });
  });

  it('shares one request between concurrent refreshes', async () => {
    let calls = 0;
    const store = createStore(api(async () => {
      calls += 1;
      return [];
    }));
    await Promise.all([store.refresh(), store.refresh()]);
    expect(calls).toBe(1);
  });

  it('applies a saved or deleted recipe and notifies', async () => {
    const store = createStore(api(async () => [recipe('a')]));
    await store.refresh();
    let notified = 0;
    store.subscribe(() => (notified += 1));
    store.put(recipe('b'));
    store.delete('a');
    expect([...store.state().recipes.keys()]).toEqual(['b']);
    expect(notified).toBe(2);
  });

  it('reports missing rights when the member list comes back empty: RLS hides everything from a non-member (VR-19)', async () => {
    const store = createStore(api(async () => [], new Map()));
    await store.refresh();
    expect(store.state()).toMatchObject({ status: 'loading', error: MESSAGES.forbidden });
  });

  it('drops the answer of a load that was still running when the user signed out', async () => {
    let finish: (recipes: Recipe[]) => void = () => undefined;
    const store = createStore(api(() => new Promise((resolve) => (finish = resolve))));
    const pending = store.refresh();
    store.clear();
    finish([recipe('a')]);
    await pending;
    expect(store.state()).toMatchObject({ status: 'loading', error: null });
    expect(store.state().recipes.size).toBe(0);
  });
});
