/**
 * The home view (VR-21, V6): the search field that opens Reseptit, the
 * recipes viewed recently on this device and the newest recipes, so each user
 * sees what the other has added. V9 adds the user's favourites.
 */
import { EMPTY_FILTER } from '../core/list-filter.ts';
import type { Recipe } from '../core/recipe.ts';
import { searchRecipes } from '../core/search.ts';
import { hashes } from '../router.ts';
import type { Draft } from '../state/drafts.ts';
import type { ImageUrls } from '../state/image-cache.ts';
import type { StoreState } from '../state/store.ts';
import { createThumbLoader, recipeCard, type ThumbLoader } from './cards.ts';
import { byId, element } from './dom.ts';
import { renderNotices } from './notices.ts';
import { recipeIndex } from './recipe-index.ts';

/** How many recipes each section shows (as in the approved mockup, decision 0009). */
export const HOME_RECENT = 3;
export const HOME_NEWEST = 3;

export interface HomeActions {
  refresh(): void;
  thumbs: ImageUrls;
}

let loader: ThumbLoader | null = null;

function section(title: string, recipes: readonly Recipe[], thumbs: ThumbLoader, link?: { text: string; href: string }): HTMLElement {
  const box = element('section');
  const head = element('div', '', 'section-head');
  head.append(element('h2', title));
  if (link) {
    const a = element('a', link.text);
    a.href = link.href;
    head.append(a);
  }
  const list = element('ul', '', 'cards list');
  list.append(...recipes.map((recipe) => recipeCard(recipe, thumbs, 'list')));
  box.append(head, list);
  return box;
}

export function renderHome(state: StoreState, drafts: readonly Draft[], recentIds: readonly string[], actions: HomeActions): void {
  const content = byId('home-content');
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

  // Recipes deleted meanwhile are skipped.
  const recent = recentIds.flatMap((id) => state.recipes.get(id) ?? []).slice(0, HOME_RECENT);
  if (recent.length > 0) content.append(section('Viimeksi katsotut', recent, loader));
  // Newest first, in the same order as the Reseptit tab's default (VR-03).
  const newest = searchRecipes(recipeIndex(state.recipes), EMPTY_FILTER).slice(0, HOME_NEWEST);
  content.append(section('Uusimmat', newest, loader, { text: 'Kaikki reseptit', href: hashes.list }));
}
