/**
 * The signed-in user's favourites in Supabase (VR-24, SQL 005, decision 0012).
 * The app never names a user: the database rule (RLS) limits every request to
 * the user's own rows, and user_id comes from the session.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { BackendError } from './recipes.ts';
import type { BackendErrorLike } from './errors.ts';

/** Postgres unique_violation: the favourite is stored already (e.g. added on the other phone). */
export const ALREADY_FAVORITE = '23505';
/** Postgres foreign_key_violation: the recipe is no longer stored (the other user deleted it). */
export const RECIPE_GONE = '23503';
export const RECIPE_GONE_MESSAGE = 'Reseptiä ei enää ole. Toinen käyttäjä on voinut poistaa sen.';

export interface FavoriteApi {
  /** The ids of the recipes the signed-in user has marked. */
  load(): Promise<string[]>;
  /** Marks a recipe; one marked already counts as done. */
  add(recipeId: string): Promise<void>;
  /** Unmarks a recipe; one not marked counts as done. */
  remove(recipeId: string): Promise<void>;
}

interface Result {
  data: unknown;
  error: (BackendErrorLike & { message?: string }) | null;
  status: number;
}

function check(result: Result): void {
  if (result.error) throw new BackendError({ ...result.error, status: result.status });
}

export function createFavoriteApi(client: SupabaseClient): FavoriteApi {
  return {
    async load() {
      const result: Result = await client.from('favorites').select('recipe_id');
      check(result);
      const rows = Array.isArray(result.data) ? (result.data as { recipe_id?: unknown }[]) : [];
      return rows.flatMap((row) => (typeof row.recipe_id === 'string' ? [row.recipe_id] : []));
    },
    async add(recipeId) {
      const result: Result = await client.from('favorites').insert({ recipe_id: recipeId });
      if (result.error?.code === ALREADY_FAVORITE) return;
      if (result.error?.code === RECIPE_GONE) throw new Error(RECIPE_GONE_MESSAGE);
      check(result);
    },
    async remove(recipeId) {
      check(await client.from('favorites').delete().eq('recipe_id', recipeId));
    },
  };
}
