/**
 * Text search and tag filtering in memory (A6). Pure functions: the index is
 * built once when the recipes are loaded, and each keystroke only compares
 * prepared strings (EV-03).
 */

/** The fields search needs; the full recipe type may carry more. */
export interface SearchableRecipe {
  id: string;
  title: string;
  tags: readonly string[];
  ingredients: readonly { original: string; group: string }[];
  instructions: string;
  source: string | null;
  /** HS-10: a category id or null; not searched as text. */
  category?: string | null;
  /** ISO time from the database. */
  createdAt: string;
}

export type SortOrder = 'newest' | 'alphabetical';

/** HS-04: title matches first, then tag, ingredient and instruction matches; source last. */
const FIELDS = ['title', 'tags', 'ingredients', 'instructions', 'source'] as const;

export interface IndexedRecipe<R extends SearchableRecipe> {
  recipe: R;
  /** Normalised text per field, in the order of FIELDS. */
  fields: readonly string[];
  tagSet: ReadonlySet<string>;
  createdTime: number;
}

/**
 * HS-02: case is ignored, but Ä, Ö and Å stay their own letters (no accent
 * folding). Punctuation is removed, so "kana-pasta" is found with "kanapasta",
 * and runs of whitespace become one space. NFC first, so a decomposed "ä"
 * (a + combining mark) is not reduced to "a".
 */
export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFC')
    .toLocaleLowerCase('fi')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Lower-case tag, the form in which tags are stored (A5). */
export function normalizeTag(tag: string): string {
  return tag.normalize('NFC').trim().toLocaleLowerCase('fi');
}

export function buildSearchIndex<R extends SearchableRecipe>(recipes: readonly R[]): IndexedRecipe<R>[] {
  return recipes.map((recipe) => ({
    recipe,
    fields: [
      recipe.title,
      recipe.tags.join(' '),
      recipe.ingredients.map((line) => `${line.group} ${line.original}`).join(' '),
      recipe.instructions,
      recipe.source ?? '',
    ].map(normalizeForSearch),
    tagSet: new Set(recipe.tags.map(normalizeTag)),
    createdTime: Date.parse(recipe.createdAt),
  }));
}

export interface SearchOptions {
  query: string;
  /** Selected tags: a recipe must have all of them (HS-05). */
  tags: readonly string[];
  order: SortOrder;
  /** HS-10: only the recipes of this category; null or missing = every recipe. */
  category?: string | null;
}

const collator = new Intl.Collator('fi', { sensitivity: 'base', numeric: true });

function compareInOrder<R extends SearchableRecipe>(order: SortOrder, a: IndexedRecipe<R>, b: IndexedRecipe<R>): number {
  const primary =
    order === 'newest' ? b.createdTime - a.createdTime : collator.compare(a.recipe.title, b.recipe.title);
  return primary || collator.compare(a.recipe.title, b.recipe.title) || (a.recipe.id < b.recipe.id ? -1 : a.recipe.id > b.recipe.id ? 1 : 0);
}

/**
 * The rank group of a recipe for the query words (HS-04), or -1 if some word
 * is found nowhere (HS-03). Each word counts in the best field where it is
 * found; the recipe ranks by its weakest word. "kana" in the title and
 * "kookos" only in the ingredients rank as an ingredient match.
 */
function rankGroup(fields: readonly string[], words: readonly string[]): number {
  let group = 0;
  for (const word of words) {
    const best = fields.findIndex((field) => field.includes(word));
    if (best === -1) return -1;
    group = Math.max(group, best);
  }
  return group;
}

/** HS-01–HS-06, HS-10: the recipes that match the text, all selected tags and the category, best matches first. */
export function searchRecipes<R extends SearchableRecipe>(index: readonly IndexedRecipe<R>[], options: SearchOptions): R[] {
  const words = normalizeForSearch(options.query).split(' ').filter((word) => word !== '');
  const tags = options.tags.map(normalizeTag);

  const hits: { entry: IndexedRecipe<R>; group: number }[] = [];
  const category = options.category ?? null;
  for (const entry of index) {
    if (category !== null && entry.recipe.category !== category) continue;
    if (!tags.every((tag) => entry.tagSet.has(tag))) continue;
    const group = rankGroup(entry.fields, words);
    if (group !== -1) hits.push({ entry, group });
  }
  hits.sort((a, b) => a.group - b.group || compareInOrder(options.order, a.entry, b.entry));
  return hits.map((hit) => hit.entry.recipe);
}

export interface TagCount {
  tag: string;
  count: number;
}

/** HS-08: every tag in use with the number of recipes using it, most used first (ties alphabetically). */
export function tagCounts(recipes: readonly Pick<SearchableRecipe, 'tags'>[]): TagCount[] {
  const counts = new Map<string, number>();
  for (const recipe of recipes) {
    for (const tag of new Set(recipe.tags.map(normalizeTag))) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || collator.compare(a.tag, b.tag));
}
