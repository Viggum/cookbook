/**
 * Recipe data in Supabase (B3). Every access goes through the database rules
 * (RLS): the app only asks, the database decides.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { recipeFromRow, recipeToRow, type Recipe, type RecipeInput } from '../core/recipe.ts';
import { backendErrorMessage, type BackendErrorLike } from './errors.ts';

/** A failed request, with the Finnish message to show (VR-19). */
export class BackendError extends Error {
  constructor(error: BackendErrorLike & { message?: string }) {
    super(backendErrorMessage(error));
    this.name = 'BackendError';
  }
}

interface Result {
  data: unknown;
  error: (BackendErrorLike & { message?: string }) | null;
  status: number;
}

function rowsOf(result: Result): unknown[] {
  // postgrest-js gives the HTTP status beside the error; status 0 = no response.
  if (result.error) throw new BackendError({ ...result.error, status: result.status });
  return Array.isArray(result.data) ? result.data : [];
}

/** The operations the views need; RecipeApi is also implemented by a fake in the tests. */
export interface RecipeApi {
  loadAll(): Promise<Recipe[]>;
  loadMemberNames(): Promise<Map<string, string>>;
  insert(input: RecipeInput): Promise<Recipe>;
  /** VR-15: saves only if updated_at is still `baseUpdatedAt`; null = someone saved in between (or deleted). */
  updateIfUnchanged(id: string, input: RecipeInput, baseUpdatedAt: string): Promise<Recipe | null>;
  /** Saves over whatever is stored; null = the recipe no longer exists. */
  overwrite(id: string, input: RecipeInput): Promise<Recipe | null>;
  remove(id: string): Promise<void>;
}

export function createRecipeApi(client: SupabaseClient): RecipeApi {
  const one = (result: Result): Recipe | null => {
    const rows = rowsOf(result);
    return rows.length === 0 ? null : recipeFromRow(rows[0]);
  };
  return {
    async loadAll() {
      return rowsOf(await client.from('recipes').select('*')).map(recipeFromRow);
    },
    async loadMemberNames() {
      const rows = rowsOf(await client.from('members').select('user_id, display_name'));
      const names = new Map<string, string>();
      for (const row of rows as { user_id?: unknown; display_name?: unknown }[]) {
        if (typeof row.user_id === 'string' && typeof row.display_name === 'string') names.set(row.user_id, row.display_name);
      }
      return names;
    },
    async insert(input) {
      const recipe = one(await client.from('recipes').insert(recipeToRow(input)).select());
      if (!recipe) throw new BackendError({ code: 'insert_returned_nothing' });
      return recipe;
    },
    async updateIfUnchanged(id, input, baseUpdatedAt) {
      return one(await client.from('recipes').update(recipeToRow(input)).eq('id', id).eq('updated_at', baseUpdatedAt).select());
    },
    async overwrite(id, input) {
      return one(await client.from('recipes').update(recipeToRow(input)).eq('id', id).select());
    },
    async remove(id) {
      rowsOf(await client.from('recipes').delete().eq('id', id).select('id'));
    },
  };
}

export type SaveOutcome = { status: 'saved'; recipe: Recipe } | { status: 'cancelled' };

/**
 * Saves a new or edited recipe (EV-01: "saved" only after the database confirms).
 * If someone else saved the recipe after editing began, `confirmOverwrite` asks
 * the user whether to replace their change (VR-15). If the recipe was deleted
 * meanwhile, the edit is saved as a new recipe, so nothing typed is lost.
 */
export async function saveRecipe(
  api: RecipeApi,
  target: { id: string; baseUpdatedAt: string } | null,
  input: RecipeInput,
  confirmOverwrite: () => Promise<boolean>,
): Promise<SaveOutcome> {
  if (target === null) return { status: 'saved', recipe: await api.insert(input) };

  const saved = await api.updateIfUnchanged(target.id, input, target.baseUpdatedAt);
  if (saved) return { status: 'saved', recipe: saved };

  if (!(await confirmOverwrite())) return { status: 'cancelled' };
  const overwritten = await api.overwrite(target.id, input);
  return { status: 'saved', recipe: overwritten ?? (await api.insert(input)) };
}
