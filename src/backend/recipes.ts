/**
 * Recipe data in Supabase (B3). Every access goes through the database rules
 * (RLS): the app only asks, the database decides.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ImageFiles } from '../core/images.ts';
import { recipeFromRow, recipeToRow, recipeToStoredRow, type Recipe, type RecipeInput } from '../core/recipe.ts';
import { backendErrorMessage, type BackendErrorLike } from './errors.ts';
import type { CompressedImage, ImageApi } from './images.ts';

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
  /** The id is made on the phone, so the image can be stored under it before the row exists (EV-01, decision 0005). */
  insert(id: string, input: RecipeInput): Promise<Recipe>;
  /** VR-15: saves only if updated_at is still `baseUpdatedAt`; null = someone saved in between (or deleted). */
  updateIfUnchanged(id: string, input: RecipeInput, baseUpdatedAt: string): Promise<Recipe | null>;
  /** Saves over whatever is stored; null = the recipe no longer exists. */
  overwrite(id: string, input: RecipeInput): Promise<Recipe | null>;
  /** The image files stored now; null = the recipe no longer exists. */
  storedImage(id: string): Promise<{ image: ImageFiles | null } | null>;
  /** Deletes the recipe and returns the image files it had (null = it had none, or was already deleted). */
  remove(id: string): Promise<ImageFiles | null>;
  /** Inserts a recipe from a backup as it was, its id, times and users included (VR-18). */
  restore(recipe: Recipe): Promise<void>;
  /** VR-17 (SQL 006): removes a tag from every recipe at once and returns the changed recipes. */
  removeTag(tag: string): Promise<Recipe[]>;
}

export function createRecipeApi(client: SupabaseClient): RecipeApi {
  const one = (result: Result): Recipe | null => {
    const rows = rowsOf(result);
    return rows.length === 0 ? null : recipeFromRow(rows[0]);
  };
  const imageOf = (row: unknown): ImageFiles | null => {
    const { image_path: imagePath, thumb_path: thumbPath } = (row ?? {}) as Record<string, unknown>;
    return typeof imagePath === 'string' && imagePath !== '' && typeof thumbPath === 'string' && thumbPath !== '' ? { imagePath, thumbPath } : null;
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
    async insert(id, input) {
      const recipe = one(await client.from('recipes').insert({ id, ...recipeToRow(input) }).select());
      if (!recipe) throw new BackendError({ code: 'insert_returned_nothing' });
      return recipe;
    },
    async updateIfUnchanged(id, input, baseUpdatedAt) {
      return one(await client.from('recipes').update(recipeToRow(input)).eq('id', id).eq('updated_at', baseUpdatedAt).select());
    },
    async overwrite(id, input) {
      return one(await client.from('recipes').update(recipeToRow(input)).eq('id', id).select());
    },
    async storedImage(id) {
      const rows = rowsOf(await client.from('recipes').select('image_path, thumb_path').eq('id', id));
      return rows.length === 0 ? null : { image: imageOf(rows[0]) };
    },
    async remove(id) {
      const rows = rowsOf(await client.from('recipes').delete().eq('id', id).select('image_path, thumb_path'));
      return rows.length === 0 ? null : imageOf(rows[0]);
    },
    async restore(recipe) {
      // No update trigger on insert: created_* and updated_* are stored as given.
      rowsOf(await client.from('recipes').insert(recipeToStoredRow(recipe)));
    },
    async removeTag(tag) {
      return rowsOf(await client.rpc('remove_tag', { tag_name: tag })).map(recipeFromRow);
    },
  };
}

/** What the form does to the image (VR-13). */
export type ImageChange = { kind: 'keep' } | { kind: 'remove' } | { kind: 'new'; image: CompressedImage };

export type SaveOutcome = { status: 'saved'; recipe: Recipe } | { status: 'cancelled' };

export interface SaveDeps {
  api: RecipeApi;
  images: ImageApi;
  /** A new recipe id (crypto.randomUUID in the app). */
  newId: () => string;
}

const sameFiles = (a: ImageFiles | null, b: ImageFiles | null): boolean =>
  a?.imagePath === b?.imagePath && a?.thumbPath === b?.thumbPath;

/**
 * Saves a new or edited recipe with its image (EV-01): the new image is
 * uploaded first and the row after it; "saved" only after the database
 * confirms. If the row is not saved (an error, or the user cancels), the
 * just-uploaded files are removed, but after an error only when the database
 * confirms that the row does not use them. The files the row had before are removed
 * only after a confirmed save that no longer uses them (VR-13).
 *
 * If someone else saved the recipe after editing began, `confirmOverwrite`
 * asks the user whether to replace their change (VR-15). If the recipe was
 * deleted meanwhile, the edit is saved again under the same id, so nothing
 * typed is lost.
 */
export async function saveRecipe(
  deps: SaveDeps,
  target: { id: string; baseUpdatedAt: string } | null,
  fields: RecipeInput,
  change: ImageChange,
  confirmOverwrite: () => Promise<boolean>,
): Promise<SaveOutcome> {
  const { api, images } = deps;
  const id = target?.id ?? deps.newId();
  const uploaded = change.kind === 'new' ? await images.upload(id, change.image) : null;
  // Kept: the image columns are not written at all (decision 0005).
  const input: RecipeInput = { ...fields, image: change.kind === 'keep' ? undefined : uploaded };

  let outcome: { recipe: Recipe; replaced: ImageFiles | null } | null;
  try {
    outcome = await saveRow(api, id, target, input, change.kind !== 'keep', confirmOverwrite);
  } catch (error) {
    // The write may have reached the database even though its answer was lost (a dropped
    // connection). Remove the new files only when the row is known not to use them; if that
    // cannot be checked, leave them: an unused file is harmless, a row without its file is not.
    if (uploaded && (await rowDoesNotUse(api, id, uploaded))) await images.remove([uploaded]);
    throw error;
  }
  if (outcome === null) {
    if (uploaded) await images.remove([uploaded]);
    return { status: 'cancelled' };
  }
  const { recipe, replaced } = outcome;
  if (replaced !== null && !sameFiles(replaced, recipe.image)) await images.remove([replaced]);
  return { status: 'saved', recipe };
}

/** True only when the database confirms that the row (if any) does not use these files. */
export async function rowDoesNotUse(api: Pick<RecipeApi, 'storedImage'>, id: string, files: ImageFiles): Promise<boolean> {
  try {
    const stored = await api.storedImage(id);
    return stored === null || !sameFiles(stored.image, files);
  } catch {
    return false;
  }
}

/** The row part of saveRecipe; `replaced` = the image files the row had before (when the image changes). */
async function saveRow(
  api: RecipeApi,
  id: string,
  target: { id: string; baseUpdatedAt: string } | null,
  input: RecipeInput,
  imageChanges: boolean,
  confirmOverwrite: () => Promise<boolean>,
): Promise<{ recipe: Recipe; replaced: ImageFiles | null } | null> {
  if (target === null) return { recipe: await api.insert(id, input), replaced: null };

  // Read just before writing: the files to remove after the save. If the row changes in between,
  // the conditional update fails and they are read again before overwriting.
  const before = imageChanges ? await api.storedImage(id) : null;
  const saved = await api.updateIfUnchanged(id, input, target.baseUpdatedAt);
  if (saved) return { recipe: saved, replaced: before?.image ?? null };

  if (!(await confirmOverwrite())) return null;
  const current = imageChanges ? await api.storedImage(id) : null;
  const overwritten = await api.overwrite(id, input);
  if (overwritten) return { recipe: overwritten, replaced: current?.image ?? null };
  return { recipe: await api.insert(id, input), replaced: null };
}

/** Deletes a recipe (VR-14) and after that its image files (VR-13). */
export async function deleteRecipe(deps: Pick<SaveDeps, 'api' | 'images'>, id: string): Promise<void> {
  const files = await deps.api.remove(id);
  if (files) await deps.images.remove([files]);
}
