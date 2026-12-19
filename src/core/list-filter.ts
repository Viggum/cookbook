/**
 * The search state of the list (A6) and the pure helpers of its view. The
 * state lives in memory while the app runs, so it survives opening a recipe
 * and coming back (HS-09); it is not stored on the device (decision 0006).
 */
import { buildSearchIndex, normalizeTag, tagCounts, type IndexedRecipe, type SearchableRecipe, type SearchOptions, type TagCount } from './search.ts';

export type ListFilter = SearchOptions;

/** VR-03: newest first by default, nothing typed or selected. */
export const EMPTY_FILTER: ListFilter = { query: '', tags: [], order: 'newest' };

/** Text or tags narrow the list (HS-07); the order does not. */
export function isFiltering(filter: ListFilter): boolean {
  return filter.query.trim() !== '' || filter.tags.length > 0;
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

/** HS-07: Tyhjennä returns the whole list; the chosen order stays. */
export function clearFilter(filter: ListFilter): ListFilter {
  return { ...filter, query: '', tags: [] };
}

/**
 * HS-08 (decision 0006): every tag in use, each with the number of all
 * recipes that use it, most used first; the counts do not change with the
 * search. Selected tags are left out: they are listed above the list (HS-05).
 */
export function tagMenu(all: readonly Pick<SearchableRecipe, 'tags'>[], selected: readonly string[]): TagCount[] {
  const chosen = new Set(selected.map(normalizeTag));
  return tagCounts(all).filter((entry) => !chosen.has(entry.tag));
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
