/**
 * The recipe as the app uses it, its database row form, and the small pure
 * helpers of the recipe and edit views (A5, VR-05, VR-08–VR-11, TS-05).
 */
import { isCategory } from './categories.ts';
import { formatCookTime, isCookTime, parseCookTime } from './cook-time.ts';
import type { ImageFiles } from './images.ts';
import { parseIngredientLine, parseIngredients, type IngredientLine } from './ingredients.ts';
import { normalizeTag } from './search.ts';

export interface Recipe {
  id: string;
  title: string;
  servings: number;
  /** VR-22: whole minutes, or null when not given. */
  totalMinutes: number | null;
  /** VR-23: a category id (src/core/categories.json), or null. */
  category: string | null;
  ingredients: IngredientLine[];
  instructions: string;
  tags: string[];
  source: string | null;
  /** Both stored files, or null when the recipe has no image (VR-13). */
  image: ImageFiles | null;
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  /** Kept exactly as the database gave it (microseconds): the VR-15 check compares it as text. */
  updatedAt: string;
}

/** What the edit form produces and the database stores (the rest is set by the database). */
export interface RecipeInput {
  title: string;
  servings: number;
  totalMinutes: number | null;
  category: string | null;
  ingredients: IngredientLine[];
  instructions: string;
  tags: string[];
  source: string | null;
  /** The image columns to write; undefined leaves them as stored (decision 0005), null removes the image. */
  image?: ImageFiles | null;
}

export const TITLE_MAX = 200;
export const SERVINGS_MIN = 1;
export const SERVINGS_MAX = 99;
export const DEFAULT_SERVINGS = 4;

const isString = (value: unknown): value is string => typeof value === 'string';
const isNumberOrNull = (value: unknown): value is number | null => value === null || (typeof value === 'number' && Number.isFinite(value));

/**
 * One stored ingredient line. A line of an unexpected shape (e.g. written by a
 * newer or older version) is parsed again from its original text, so it is
 * never lost (A5).
 */
function ingredientFromJson(value: unknown): IngredientLine | null {
  if (typeof value !== 'object' || value === null) return null;
  const line = value as Record<string, unknown>;
  if (!isString(line.original)) return null;
  const group = isString(line.group) ? line.group : '';
  if (
    typeof line.heading === 'boolean' &&
    isNumberOrNull(line.amount) &&
    isNumberOrNull(line.amountMax) &&
    isString(line.unit) &&
    isString(line.name)
  ) {
    return { original: line.original, heading: line.heading, group, amount: line.amount, amountMax: line.amountMax, unit: line.unit, name: line.name };
  }
  return parseIngredientLine(line.original, group);
}

/** A database row (snake_case, untyped) → Recipe. Throws if a required field is missing. */
export function recipeFromRow(row: unknown): Recipe {
  if (typeof row !== 'object' || row === null) throw new Error('Recipe row is not an object');
  const r = row as Record<string, unknown>;
  for (const key of ['id', 'title', 'created_by', 'created_at', 'updated_by', 'updated_at'] as const) {
    if (!isString(r[key])) throw new Error(`Recipe row: ${key} missing`);
  }
  return {
    id: r.id as string,
    title: r.title as string,
    servings: typeof r.servings === 'number' ? r.servings : DEFAULT_SERVINGS,
    // Missing in rows and backups made before V8; a value this version cannot store is read as none.
    totalMinutes: isCookTime(r.total_minutes) ? r.total_minutes : null,
    category: isCategory(r.category) ? r.category : null,
    ingredients: Array.isArray(r.ingredients) ? r.ingredients.map(ingredientFromJson).filter((line) => line !== null) : [],
    instructions: isString(r.instructions) ? r.instructions : '',
    tags: Array.isArray(r.tags) ? r.tags.filter(isString) : [],
    source: isString(r.source) && r.source !== '' ? r.source : null,
    image: isString(r.image_path) && r.image_path !== '' && isString(r.thumb_path) && r.thumb_path !== '' ? { imagePath: r.image_path, thumbPath: r.thumb_path } : null,
    createdBy: r.created_by as string,
    createdAt: r.created_at as string,
    updatedBy: r.updated_by as string,
    updatedAt: r.updated_at as string,
  };
}

export function recipeToRow(input: RecipeInput): Record<string, unknown> {
  const row: Record<string, unknown> = {
    title: input.title,
    servings: input.servings,
    total_minutes: input.totalMinutes,
    category: input.category,
    ingredients: input.ingredients,
    instructions: input.instructions,
    tags: input.tags,
    source: input.source,
  };
  if (input.image !== undefined) {
    row.image_path = input.image?.imagePath ?? null;
    row.thumb_path = input.image?.thumbPath ?? null;
  }
  return row;
}

/** The whole row as stored, metadata included: the inverse of recipeFromRow (backup, VR-18). */
export function recipeToStoredRow(recipe: Recipe): Record<string, unknown> {
  return {
    id: recipe.id,
    ...recipeToRow({ ...recipe, image: recipe.image }),
    created_by: recipe.createdBy,
    created_at: recipe.createdAt,
    updated_by: recipe.updatedBy,
    updated_at: recipe.updatedAt,
  };
}

/** The ingredients text area of the edit form, rebuilt from the stored lines. */
export function ingredientsText(lines: readonly IngredientLine[]): string {
  return lines.map((line) => line.original).join('\n');
}

/** VR-11: paragraphs separated by an empty line are the numbered steps. */
export function instructionSteps(text: string): string[] {
  return text
    .split(/\r?\n\s*\r?\n/)
    .map((step) => step.trim())
    .filter((step) => step !== '');
}

/** TS-05: the source is a link only when it starts with https:// or http://; otherwise it is plain text. */
export function sourceLink(source: string | null): string | null {
  if (source === null || !/^https?:\/\//i.test(source.trim())) return null;
  try {
    const url = new URL(source.trim());
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * What the form does to the image (VR-13): keep the stored one (or none),
 * remove it, or replace it with a newly chosen one (whose files are kept
 * outside the form, src/state/draft-images.ts).
 */
export type ImageChoice = 'keep' | 'remove' | 'new';

/** The fields of the edit form as typed. */
export interface RecipeForm {
  title: string;
  servings: string;
  /** VR-22: as typed ("1 h 30 min"); read with parseCookTime. */
  time: string;
  /** A category id, or '' for none. */
  category: string;
  ingredients: string;
  instructions: string;
  tags: string[];
  source: string;
  image: ImageChoice;
}

export type FormErrors = Partial<Record<'title' | 'servings' | 'time', string>>;

/** VR-08: checks the form and builds the stored recipe; title and servings are required, a typed time must be readable. */
export function recipeInputFromForm(form: RecipeForm): { input: RecipeInput; errors: {} } | { input: null; errors: FormErrors } {
  const errors: FormErrors = {};
  const title = form.title.trim();
  if (title === '') errors.title = 'Anna reseptille nimi.';
  else if (title.length > TITLE_MAX) errors.title = `Nimi on liian pitkä (enintään ${TITLE_MAX} merkkiä).`;

  const servingsText = form.servings.trim();
  const servings = Number(servingsText);
  if (!/^\d+$/.test(servingsText) || servings < SERVINGS_MIN || servings > SERVINGS_MAX) {
    errors.servings = `Annosmäärä on kokonaisluku ${SERVINGS_MIN}–${SERVINGS_MAX}.`;
  }
  const time = parseCookTime(form.time);
  if (!time.ok) errors.time = time.error;
  if (!time.ok || Object.keys(errors).length > 0) return { input: null, errors };

  return {
    input: {
      title,
      servings,
      totalMinutes: time.minutes,
      category: isCategory(form.category) ? form.category : null,
      ingredients: parseIngredients(form.ingredients),
      instructions: form.instructions.trim(),
      tags: uniqueTags(form.tags),
      source: form.source.trim() === '' ? null : form.source.trim(),
    },
    errors: {},
  };
}

/** Tags in stored form: lower case, trimmed, no empties or repeats, in the order given (A5, VR-17). */
export function uniqueTags(tags: readonly string[]): string[] {
  return [...new Set(tags.map(normalizeTag).filter((tag) => tag !== ''))];
}

export function formFromRecipe(recipe: Recipe): RecipeForm {
  return {
    title: recipe.title,
    servings: String(recipe.servings),
    time: recipe.totalMinutes === null ? '' : formatCookTime(recipe.totalMinutes),
    category: recipe.category ?? '',
    ingredients: ingredientsText(recipe.ingredients),
    instructions: recipe.instructions,
    tags: [...recipe.tags],
    source: recipe.source ?? '',
    image: 'keep',
  };
}

export function emptyForm(): RecipeForm {
  return { title: '', servings: String(DEFAULT_SERVINGS), time: '', category: '', ingredients: '', instructions: '', tags: [], source: '', image: 'keep' };
}

/** Same content, so leaving the form loses nothing. */
export function sameForm(a: RecipeForm, b: RecipeForm): boolean {
  return (
    a.title === b.title &&
    a.servings === b.servings &&
    a.time === b.time &&
    a.category === b.category &&
    a.ingredients === b.ingredients &&
    a.instructions === b.instructions &&
    a.source === b.source &&
    a.image === b.image &&
    a.tags.join('\n') === b.tags.join('\n')
  );
}
