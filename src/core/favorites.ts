/**
 * The favourites shown on the Suosikit tab and on Koti (VR-24, decision 0012):
 * the user's favourite recipes in A–Ö order, by the same comparison as the
 * Reseptit tab. Favourites of recipes no longer stored are skipped.
 */
import { EMPTY_FILTER, type ListFilter } from './list-filter.ts';
import { searchRecipes, type IndexedRecipe, type SearchableRecipe } from './search.ts';

const ALPHABETICAL: ListFilter = { ...EMPTY_FILTER, order: 'alphabetical' };

export function favoriteRecipes<R extends SearchableRecipe & { id: string }>(index: readonly IndexedRecipe<R>[], favorites: ReadonlySet<string>): R[] {
  if (favorites.size === 0) return [];
  return searchRecipes(index, ALPHABETICAL).filter((recipe) => favorites.has(recipe.id));
}
