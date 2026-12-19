/**
 * Unsaved edit forms on the device (VR-16): written on every change, kept on a
 * failed save, and still there if iOS closes the app in the middle of editing.
 * Removed only after a successful save or when the user discards the changes.
 *
 * Keys start with the app id (TS-07): "cookbook:draft:<recipe id | new>".
 */
import type { ImageChoice, RecipeForm } from '../core/recipe.ts';

export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

const PREFIX = 'cookbook:draft:';
export const NEW_RECIPE = 'new';

export interface Draft {
  /** Recipe id, or NEW_RECIPE. */
  recipeId: string;
  form: RecipeForm;
  /** updated_at of the recipe when editing started (VR-15); null for a new recipe. */
  baseUpdatedAt: string | null;
  savedAt: string;
}

const IMAGE_CHOICES: readonly unknown[] = ['keep', 'remove', 'new'] satisfies ImageChoice[];

/**
 * The stored form, or null if it is not one. A draft written before V3 has no
 * image choice: it kept the image. One written before V8 has no time or
 * category: they were empty.
 */
function formOf(value: unknown): RecipeForm | null {
  if (typeof value !== 'object' || value === null) return null;
  const form = value as Record<string, unknown>;
  const valid =
    ['title', 'servings', 'ingredients', 'instructions', 'source'].every((key) => typeof form[key] === 'string') &&
    Array.isArray(form.tags) &&
    form.tags.every((tag) => typeof tag === 'string') &&
    (form.image === undefined || IMAGE_CHOICES.includes(form.image)) &&
    ['time', 'category'].every((key) => form[key] === undefined || typeof form[key] === 'string');
  if (!valid) return null;
  const text = form as Record<'title' | 'servings' | 'ingredients' | 'instructions' | 'source', string>;
  return {
    title: text.title,
    servings: text.servings,
    time: (form.time as string | undefined) ?? '',
    category: (form.category as string | undefined) ?? '',
    ingredients: text.ingredients,
    instructions: text.instructions,
    tags: form.tags as string[],
    source: text.source,
    image: (form.image ?? 'keep') as ImageChoice,
  };
}

function parseDraft(text: string | null): Draft | null {
  if (text === null) return null;
  try {
    const value = JSON.parse(text) as Record<string, unknown>;
    const form = formOf(value.form);
    if (typeof value.recipeId !== 'string' || form === null || typeof value.savedAt !== 'string') return null;
    const base = value.baseUpdatedAt;
    if (base !== null && typeof base !== 'string') return null;
    return { recipeId: value.recipeId, form, baseUpdatedAt: base, savedAt: value.savedAt };
  } catch {
    return null;
  }
}

/** Returns false if the device refused to store it (e.g. storage full); the form itself is not lost. */
export function saveDraft(store: KeyValueStore, draft: Draft): boolean {
  try {
    store.setItem(PREFIX + draft.recipeId, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function loadDraft(store: KeyValueStore, recipeId: string): Draft | null {
  return parseDraft(store.getItem(PREFIX + recipeId));
}

export function removeDraft(store: KeyValueStore, recipeId: string): void {
  store.removeItem(PREFIX + recipeId);
}

/** Every stored draft, newest first: the list offers to continue them. */
export function listDrafts(store: KeyValueStore): Draft[] {
  const drafts: Draft[] = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (key?.startsWith(PREFIX)) {
      const draft = parseDraft(store.getItem(key));
      if (draft) drafts.push(draft);
    }
  }
  return drafts.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}
