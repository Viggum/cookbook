/**
 * The home view (VR-21): the search field that opens Reseptit, the user's
 * favourites side by side (V9), the recipes viewed recently on this device and
 * the newest recipes, so each user sees what the other has added.
 */
import { favoriteRecipes } from '../core/favorites.ts';
import { EMPTY_FILTER } from '../core/list-filter.ts';
import type { Recipe } from '../core/recipe.ts';
import { searchRecipes } from '../core/search.ts';
import { hashes } from '../router.ts';
import type { Draft } from '../state/drafts.ts';
import type { ImageUrls } from '../state/image-cache.ts';
import type { StoreState } from '../state/store.ts';
import { createThumbLoader, keepHeartFocus, recipeCard, type Favorites, type ThumbLoader } from './cards.ts';
import { byId, element } from './dom.ts';
import { renderNotices } from './notices.ts';
import { recipeIndex } from './recipe-index.ts';

/** How many recipes each section shows (as in the approved mockup, decision 0009). */
export const HOME_RECENT = 3;
export const HOME_NEWEST = 3;

export interface HomeActions {
  refresh(): void;
  thumbs: ImageUrls;
  favorites: Favorites;
}

let loader: ThumbLoader | null = null;

interface Section {
  title: string;
  recipes: readonly Recipe[];
  /** 'carousel': grid cards side by side (the favourites, as in the mockup); 'list': rows. */
  form: 'carousel' | 'list';
  link?: { text: string; href: string };
}

function section({ title, recipes, form, link }: Section, thumbs: ThumbLoader, favorites: Favorites): HTMLElement {
  const box = element('section');
  const head = element('div', '', 'section-head');
  head.append(element('h2', title));
  if (link) {
    const a = element('a', link.text);
    a.href = link.href;
    head.append(a);
  }
  const list = element('ul', '', `cards ${form}`);
  list.append(...recipes.map((recipe) => recipeCard(recipe, thumbs, form === 'carousel' ? 'grid' : 'list', favorites)));
  box.append(head, list);
  return box;
}

export function renderHome(state: StoreState, drafts: readonly Draft[], recentIds: readonly string[], actions: HomeActions): void {
  const content = byId('home-content');
  keepHeartFocus(content, () => draw(content, state, drafts, recentIds, actions));
}

function draw(content: HTMLElement, state: StoreState, drafts: readonly Draft[], recentIds: readonly string[], actions: HomeActions): void {
  if (loader?.thumbs !== actions.thumbs) loader = createThumbLoader(actions.thumbs);
  loader.reset(); // the old rows are about to go
  const notices = element('div', '', 'notices stack');
  renderNotices(notices, state, drafts, actions.refresh);
  content.replaceChildren(notices);

  if (state.status === 'loading') {
    if (state.error === null) content.append(element('p', 'Ladataan reseptejä…', 'empty'));
    return;
  }
  if (state.recipes.size === 0) {
    content.append(element('p', 'Ei vielä reseptejä. Lisää ensimmäinen +-painikkeella.', 'empty'));
    return;
  }

  const { favorites } = actions;
  const index = recipeIndex(state.recipes);
  // All of them, A–Ö (decision 0012); the section is left out until there is a favourite.
  const favorite = favoriteRecipes(index, state.favorites);
  if (favorite.length > 0) {
    content.append(section({ title: 'Suosikkisi', recipes: favorite, form: 'carousel', link: { text: 'Kaikki', href: hashes.favorites } }, loader, favorites));
  }
  // Recipes deleted meanwhile are skipped.
  const recent = recentIds.flatMap((id) => state.recipes.get(id) ?? []).slice(0, HOME_RECENT);
  if (recent.length > 0) content.append(section({ title: 'Viimeksi katsotut', recipes: recent, form: 'list' }, loader, favorites));
  // Newest first, in the same order as the Reseptit tab's default (VR-03).
  const newest = searchRecipes(index, EMPTY_FILTER).slice(0, HOME_NEWEST);
  content.append(section({ title: 'Uusimmat', recipes: newest, form: 'list', link: { text: 'Kaikki reseptit', href: hashes.list } }, loader, favorites));
}
