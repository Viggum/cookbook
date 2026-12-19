/**
 * The Suosikit tab (VR-24, V9): the signed-in user's own favourites as a grid,
 * A–Ö (decision 0012). Unmarking a heart here takes the card away at once.
 */
import { favoriteRecipes } from '../core/favorites.ts';
import type { Draft } from '../state/drafts.ts';
import type { ImageUrls } from '../state/image-cache.ts';
import type { StoreState } from '../state/store.ts';
import { createThumbLoader, keepHeartFocus, recipeCard, type Favorites, type ThumbLoader } from './cards.ts';
import { byId, element } from './dom.ts';
import { renderNotices } from './notices.ts';
import { recipeIndex } from './recipe-index.ts';

export interface FavoritesActions {
  refresh(): void;
  thumbs: ImageUrls;
  favorites: Favorites;
}

export const NO_FAVORITES = 'Ei vielä suosikkeja. Napauta reseptin sydäntä.';

let loader: ThumbLoader | null = null;

export function renderFavorites(state: StoreState, drafts: readonly Draft[], actions: FavoritesActions): void {
  renderNotices(byId('favorites-notices'), state, drafts, actions.refresh);
  if (loader?.thumbs !== actions.thumbs) loader = createThumbLoader(actions.thumbs);
  const thumbs = loader;
  const list = byId<HTMLUListElement>('favorites-list');
  keepHeartFocus(list, () => {
    thumbs.reset(); // the old cards are about to go
    if (state.status === 'loading') {
      // A failed first load shows only its notice (VR-19), never "no favourites".
      list.replaceChildren(...(state.error === null ? [element('li', 'Ladataan reseptejä…', 'empty')] : []));
      return;
    }
    const recipes = favoriteRecipes(recipeIndex(state.recipes), state.favorites);
    if (recipes.length === 0) list.replaceChildren(element('li', NO_FAVORITES, 'empty'));
    else list.replaceChildren(...recipes.map((recipe) => recipeCard(recipe, thumbs, 'grid', actions.favorites)));
  });
}
