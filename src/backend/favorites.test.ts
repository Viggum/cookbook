import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { MESSAGES } from './errors.ts';
import { ALREADY_FAVORITE, createFavoriteApi, RECIPE_GONE, RECIPE_GONE_MESSAGE } from './favorites.ts';

type Answer = { data: unknown; error: { code?: string; message?: string } | null; status: number };

/** The supabase-js calls createFavoriteApi makes, answering with `answer`; `calls` records them. */
function fakeClient(answer: Answer) {
  const calls: string[] = [];
  const client = {
    from: (table: string) => ({
      select: async (columns: string) => (calls.push(`select ${table} ${columns}`), answer),
      insert: async (row: unknown) => (calls.push(`insert ${table} ${JSON.stringify(row)}`), answer),
      delete: () => ({ eq: async (column: string, value: string) => (calls.push(`delete ${table} ${column}=${value}`), answer) }),
    }),
  };
  return { api: createFavoriteApi(client as unknown as SupabaseClient), calls };
}

const ok = (data: unknown = null): Answer => ({ data, error: null, status: 200 });

describe('favourites in Supabase (VR-24)', () => {
  it('reads the recipe ids; the database limits the rows to the user', async () => {
    const { api, calls } = fakeClient(ok([{ recipe_id: 'a' }, { recipe_id: 'b' }, { recipe_id: null }]));
    expect(await api.load()).toEqual(['a', 'b']);
    expect(calls).toEqual(['select favorites recipe_id']);
  });

  it('sends only the recipe id: user_id comes from the session', async () => {
    const { api, calls } = fakeClient(ok());
    await api.add('a');
    await api.remove('a');
    expect(calls).toEqual(['insert favorites {"recipe_id":"a"}', 'delete favorites recipe_id=a']);
  });

  it('counts a favourite stored already (the other phone) as done', async () => {
    const { api } = fakeClient({ data: null, error: { code: ALREADY_FAVORITE, message: 'duplicate key' }, status: 409 });
    await expect(api.add('a')).resolves.toBeUndefined();
  });

  it('says so when the recipe was deleted meanwhile', async () => {
    const { api } = fakeClient({ data: null, error: { code: RECIPE_GONE, message: 'foreign key' }, status: 409 });
    await expect(api.add('a')).rejects.toThrow(RECIPE_GONE_MESSAGE);
  });

  it('throws other errors with the Finnish message (VR-19)', async () => {
    const down = fakeClient({ data: null, error: { message: 'Failed to fetch' }, status: 0 });
    await expect(down.api.add('a')).rejects.toThrow(MESSAGES.unreachable);
    await expect(down.api.remove('a')).rejects.toThrow(MESSAGES.unreachable);
    await expect(down.api.load()).rejects.toThrow(MESSAGES.unreachable);
    const refused = fakeClient({ data: null, error: { code: '42501', message: 'row-level security' }, status: 403 });
    await expect(refused.api.add('a')).rejects.toThrow(MESSAGES.forbidden);
  });
});
