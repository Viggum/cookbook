/**
 * The search state of the list (A6) and the pure helpers of its view. The
 * state lives in memory while the app runs, so it survives opening a recipe
 * and coming back (HS-09); it is not stored on the device (decision 0006).
 */
import { buildSearchIndex, normalizeTag, tagCounts, type IndexedRecipe, type SearchableRecipe, type SearchOptions, type TagCount } from './search.ts';

export interface ListFilter extends SearchOptions {
  /** HS-10: the selected category id, or null for every category. */
  category: string | null;
}

/** VR-03: newest first by default, nothing typed or selected. */
export const EMPTY_FILTER: ListFilter = { query: '', tags: [], order: 'newest', category: null };

/** Text, tags or a category narrow the list (HS-07, HS-10); the order does not. */
export function isFiltering(filter: ListFilter): boolean {
  return filter.query.trim() !== '' || filter.tags.length > 0 || filter.category !== null;
}

/** HS-10: one category at a time; choosing the selected one again (or Kaikki, null) shows every category. */
export function chooseCategory(filter: ListFilter, category: string | null): ListFilter {
  return { ...filter, category: category === filter.category ? null : category };
}

/** HS-05: selects a tag (in its stored form); selecting it again changes nothing. */
export function addTag(filter: ListFilter, tag: string): ListFilter {
  const normalized = normalizeTag(tag);
  if (normalized === '' || filter.tags.includes(normalized)) return filter;
  return { ...filter, tags: [...filter.tags, normalized] };
}

/** HS-05: removes one selected tag, the others stay. */
export function removeTag(filter: ListFilter, tag: string): ListFilter {
  const normalized = normalizeTag(tag);
  return { ...filter, tags: filter.tags.filter((selected) => selected !== normalized) };
}

/** HS-07: Tyhjennä returns the whole list (text, tags and category); the chosen order stays. */
export function clearFilter(filter: ListFilter): ListFilter {
  return { ...filter, query: '', tags: [], category: null };
}

/** HS-05: the filter sheet's tag button selects a tag, or removes it when it is selected. */
export function toggleTag(filter: ListFilter, tag: string): ListFilter {
  return filter.tags.includes(normalizeTag(tag)) ? removeTag(filter, tag) : addTag(filter, tag);
}

export interface TagChoice extends TagCount {
  /** VR-17: the number of all recipes that have the tag, i.e. those a removal changes. */
  total: number;
  selected: boolean;
}

/**
 * HS-08 (decisions 0006, 0009, 0013): every tag in use, in the order of its use
 * in all recipes (most used first), so the tags do not jump while the user
 * selects. Each count is the number of the shown recipes (search, category and
 * selected tags) that have the tag: the number of hits that selecting it gives.
 * A tag that no shown recipe has keeps its place with 0 (it cannot be selected,
 * see `canSelect`). The selected tags stay in their place, marked selected;
 * they are also listed above the list (HS-05).
 */
export function tagChoices(
  all: readonly Pick<SearchableRecipe, 'tags'>[],
  shown: readonly Pick<SearchableRecipe, 'tags'>[],
  selected: readonly string[],
): TagChoice[] {
  const chosen = new Set(selected.map(normalizeTag));
  const counts = new Map(tagCounts(shown).map(({ tag, count }) => [tag, count]));
  return tagCounts(all).map(({ tag, count: total }) => ({ tag, count: counts.get(tag) ?? 0, total, selected: chosen.has(tag) }));
}

/** Decision 0013: a tag with no hits cannot be selected; a selected one can always be removed. */
export function canSelect(choice: TagChoice): boolean {
  return choice.selected || choice.count > 0;
}

/** VR-17: the question before a tag is removed from every recipe that has it. */
export function removeTagQuestion(tag: string, total: number): string {
  return `Poistetaanko tagi ”${tag}” ${total} reseptistä? Reseptit säilyvät, vain tagi poistuu niistä.`;
}

/**
 * The number on the filter button: selected tags, and the order when it is
 * not the default (V6). The category is not counted: it shows on its own row.
 */
export function filterBadge(filter: ListFilter): number {
  return filter.tags.length + (filter.order === EMPTY_FILTER.order ? 0 : 1);
}

/** The filter sheet's close button tells how many recipes the list now shows. */
export function showText(shown: number): string {
  return `Näytä ${shown} ${shown === 1 ? 'resepti' : 'reseptiä'}`;
}

/** HS-07: the number of hits while searching, otherwise the number of recipes. */
export function countText(shown: number, filtering: boolean): string {
  if (filtering) return shown === 0 ? 'Ei osumia' : `${shown} ${shown === 1 ? 'osuma' : 'osumaa'}`;
  return `${shown} ${shown === 1 ? 'resepti' : 'reseptiä'}`;
}

/**
 * EV-03: the search index is built again only when the recipes change. The
 * store gives a new map on every change, so the map itself is the key.
 */
export function createIndexCache<R extends SearchableRecipe>(): (recipes: ReadonlyMap<string, R>) => IndexedRecipe<R>[] {
  let source: ReadonlyMap<string, R> | null = null;
  let index: IndexedRecipe<R>[] = [];
  return (recipes) => {
    if (recipes !== source) {
      source = recipes;
      index = buildSearchIndex([...recipes.values()]);
    }
    return index;
  };
}
