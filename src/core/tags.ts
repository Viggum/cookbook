/**
 * Tags in the edit form (VR-17): tags are shared, a new one is born by typing
 * it, and tags already in use are suggested while typing. A tag disappears by
 * itself when no recipe uses it, because the list is built from the recipes.
 */
import { normalizeForSearch, normalizeTag, type TagCount } from './search.ts';

/**
 * Splits typed text into tags at commas and line breaks ("kana, arki").
 * The last part is still being typed unless the text ends with a separator.
 */
export function splitTagInput(text: string): { complete: string[]; rest: string } {
  const parts = text.split(/[,\n]/);
  const rest = parts.pop() ?? '';
  return { complete: parts.map(normalizeTag).filter((tag) => tag !== ''), rest };
}

/** Tags in use that contain the typed text, most used first, without the ones already chosen. */
export function tagSuggestions(inUse: readonly TagCount[], typed: string, chosen: readonly string[], limit = 8): string[] {
  const query = normalizeForSearch(typed);
  const taken = new Set(chosen.map(normalizeTag));
  return inUse
    .filter(({ tag }) => !taken.has(tag) && (query === '' || normalizeForSearch(tag).includes(query)))
    .slice(0, limit)
    .map(({ tag }) => tag);
}
