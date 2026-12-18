import { describe, expect, it, vi } from 'vitest';
import type { Recipe, RecipeInput } from '../core/recipe.ts';
import { saveRecipe, type RecipeApi } from './recipes.ts';

const input: RecipeInput = { title: 'Keitto', servings: 4, ingredients: [], instructions: '', tags: [], source: null };

function recipe(id: string, updatedAt = '2026-12-19T12:00:00.000001+00:00'): Recipe {
  return { id, ...input, createdBy: 'u1', createdAt: updatedAt, updatedBy: 'u1', updatedAt };
}

function fakeApi(stored: Map<string, Recipe>): RecipeApi & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    loadAll: async () => [...stored.values()],
    loadMemberNames: async () => new Map(),
    insert: async () => {
      calls.push('insert');
      const created = recipe('new-id');
      stored.set(created.id, created);
      return created;
    },
    updateIfUnchanged: async (id, _input, base) => {
      calls.push('updateIfUnchanged');
      const current = stored.get(id);
      if (!current || current.updatedAt !== base) return null;
      const next = recipe(id, '2026-12-19T13:00:00.000002+00:00');
      stored.set(id, next);
      return next;
    },
    overwrite: async (id) => {
      calls.push('overwrite');
      if (!stored.has(id)) return null;
      const next = recipe(id, '2026-12-19T14:00:00.000003+00:00');
      stored.set(id, next);
      return next;
    },
    remove: async (id) => void stored.delete(id),
  };
}

const BASE = '2026-12-19T10:00:00.123456+00:00';

describe('saveRecipe', () => {
  it('inserts a new recipe', async () => {
    const api = fakeApi(new Map());
    const outcome = await saveRecipe(api, null, input, async () => true);
    expect(outcome).toMatchObject({ status: 'saved', recipe: { id: 'new-id' } });
    expect(api.calls).toEqual(['insert']);
  });

  it('saves an edit when nobody saved in between, without asking', async () => {
    const api = fakeApi(new Map([['r1', recipe('r1', BASE)]]));
    const ask = vi.fn(async () => true);
    const outcome = await saveRecipe(api, { id: 'r1', baseUpdatedAt: BASE }, input, ask);
    expect(outcome.status).toBe('saved');
    expect(ask).not.toHaveBeenCalled();
    expect(api.calls).toEqual(['updateIfUnchanged']);
  });

  it('asks when someone else saved after editing began, and overwrites on yes (VR-15)', async () => {
    const api = fakeApi(new Map([['r1', recipe('r1', '2026-12-19T11:00:00.999999+00:00')]]));
    const ask = vi.fn(async () => true);
    const outcome = await saveRecipe(api, { id: 'r1', baseUpdatedAt: BASE }, input, ask);
    expect(ask).toHaveBeenCalledOnce();
    expect(outcome).toMatchObject({ status: 'saved', recipe: { id: 'r1' } });
    expect(api.calls).toEqual(['updateIfUnchanged', 'overwrite']);
  });

  it('saves nothing when the user cancels (VR-15)', async () => {
    const other = recipe('r1', '2026-12-19T11:00:00.999999+00:00');
    const stored = new Map([['r1', other]]);
    const api = fakeApi(stored);
    const outcome = await saveRecipe(api, { id: 'r1', baseUpdatedAt: BASE }, input, async () => false);
    expect(outcome).toEqual({ status: 'cancelled' });
    expect(stored.get('r1')).toBe(other);
  });

  it('a millisecond-rounded time does not count as unchanged (VR-15: updated_at kept as text)', async () => {
    const api = fakeApi(new Map([['r1', recipe('r1', BASE)]]));
    const ask = vi.fn(async () => false);
    await saveRecipe(api, { id: 'r1', baseUpdatedAt: new Date(BASE).toISOString() }, input, ask);
    expect(ask).toHaveBeenCalledOnce();
  });

  it('saves as a new recipe if the other user deleted it meanwhile, so nothing is lost', async () => {
    const api = fakeApi(new Map());
    const outcome = await saveRecipe(api, { id: 'r1', baseUpdatedAt: BASE }, input, async () => true);
    expect(outcome).toMatchObject({ status: 'saved', recipe: { id: 'new-id' } });
    expect(api.calls).toEqual(['updateIfUnchanged', 'overwrite', 'insert']);
  });

  it('passes a failure on: nothing is reported saved (EV-01)', async () => {
    const api = fakeApi(new Map());
    api.insert = async () => {
      throw new Error('Palvelu ei vastaa.');
    };
    await expect(saveRecipe(api, null, input, async () => true)).rejects.toThrow('Palvelu ei vastaa.');
  });
});
