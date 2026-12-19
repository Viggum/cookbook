/**
 * The Reseptit tab (VR-03, VR-04, A6): search with the filter button, the
 * categories (HS-10), the selected tags, the number of hits, grid or list,
 * and the cards. Order and
 * tags with their counts are in the filter sheet (V6, decision 0009). The
 * search state stays in memory while the app runs, so it is there when the
 * user comes back from a recipe or another tab (HS-09).
 */
import { CATEGORIES } from '../core/categories.ts';
import { createPullGesture, PULL_DISTANCE } from '../core/pull-gesture.ts';
import {
  chooseCategory,
  clearFilter,
  countText,
  EMPTY_FILTER,
  filterBadge,
  isFiltering,
  removeTag,
  showText,
  tagChoices,
  toggleTag,
  type ListFilter,
} from '../core/list-filter.ts';
import type { Recipe } from '../core/recipe.ts';
import { searchRecipes, type SortOrder } from '../core/search.ts';
import type { Draft } from '../state/drafts.ts';
import type { ImageUrls } from '../state/image-cache.ts';
import { readView, saveView, type ListView } from '../state/preferences.ts';
import type { StoreState } from '../state/store.ts';
import { createThumbLoader, keepHeartFocus, recipeCard, type Favorites, type ThumbLoader } from './cards.ts';
import { byId, element } from './dom.ts';
import { renderNotices } from './notices.ts';
import { recipeIndex } from './recipe-index.ts';

export interface ListActions {
  refresh(): void;
  thumbs: ImageUrls;
  favorites: Favorites;
}

let filter: ListFilter = EMPTY_FILTER;
let view: ListView = readView(localStorage);
/** What renderList drew last: typing redraws only the results from it. */
let shown: { state: StoreState; loader: ThumbLoader; favorites: Favorites } | null = null;
let loader: ThumbLoader | null = null;
const ORDERS: readonly SortOrder[] = ['newest', 'alphabetical'];
/** HS-10: Kaikki (null) and the categories, in the order of src/core/categories.json. */
const CATEGORY_CHOICES: readonly { id: string | null; name: string }[] = [{ id: null, name: 'Kaikki' }, ...CATEGORIES];
const VIEWS: readonly ListView[] = ['grid', 'list'];

export function renderList(state: StoreState, drafts: readonly Draft[], actions: ListActions): void {
  renderNotices(byId('list-notices'), state, drafts, actions.refresh);
  if (loader?.thumbs !== actions.thumbs) loader = createThumbLoader(actions.thumbs);
  shown = { state, loader, favorites: actions.favorites };
  renderResults();
}

function update(next: ListFilter): void {
  filter = next;
  renderResults();
}

/** Connects the search field, the filter sheet and the buttons once; HS-07: the list follows every keystroke. */
export function setupListFilter(): void {
  const search = byId<HTMLInputElement>('list-search');
  const sheet = byId<HTMLDialogElement>('filter-sheet');
  search.addEventListener('input', () => update({ ...filter, query: search.value }));
  // The search key closes the keyboard; the results are already there.
  search.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    search.blur();
  });
  byId('list-clear').addEventListener('click', () => update(clearFilter(filter)));
  // Made once: drawing them again on every keystroke would scroll the row back to its start.
  byId('list-categories').replaceChildren(
    ...CATEGORY_CHOICES.map(({ id, name }) => {
      const button = element('button', name);
      button.type = 'button';
      button.dataset.category = id ?? '';
      button.addEventListener('click', () => update(chooseCategory(filter, id)));
      return button;
    }),
  );
  for (const order of ORDERS) byId(`list-order-${order}`).addEventListener('click', () => update({ ...filter, order }));
  for (const choice of VIEWS) {
    byId(`list-view-${choice}`).addEventListener('click', () => {
      if (view === choice) return;
      view = choice;
      saveView(localStorage, view);
      renderResults();
    });
  }
  byId('list-filter').addEventListener('click', () => {
    search.blur(); // the keyboard would cover the sheet
    sheet.showModal();
  });
  // The sheet's Tyhjennä removes what the sheet selects: the tags (the order stays, decision 0006).
  byId('filter-clear').addEventListener('click', () => update({ ...filter, tags: [] }));
  byId('filter-done').addEventListener('click', () => sheet.close());
  // A tap on the dimmed area outside the sheet closes it.
  sheet.addEventListener('click', (event) => {
    if (event.target === sheet && outside(sheet, event)) sheet.close();
  });
}

function outside(sheet: HTMLElement, event: MouseEvent): boolean {
  const box = sheet.getBoundingClientRect();
  return event.clientY < box.top || event.clientY > box.bottom || event.clientX < box.left || event.clientX > box.right;
}

/** Opens the Reseptit tab with the keyboard up (the home view's search field). Call within the tap. */
export function focusListSearch(): void {
  byId<HTMLInputElement>('list-search').focus();
}

/** After signing out the next user starts from the whole list, newest first. */
export function resetListFilter(): void {
  filter = EMPTY_FILTER;
  shown = null;
  byId<HTMLDialogElement>('filter-sheet').close();
  byId<HTMLInputElement>('list-search').value = '';
  renderResults(); // the previous user's cards leave the page
}

function tagButton(text: string, label: string, onClick: () => void): HTMLButtonElement {
  const button = element('button', text, 'chip');
  button.type = 'button';
  button.setAttribute('aria-label', label);
  button.addEventListener('click', onClick);
  return button;
}

function renderTools(all: readonly Recipe[], results: readonly Recipe[]): void {
  const search = byId<HTMLInputElement>('list-search');
  if (search.value !== filter.query) search.value = filter.query; // Tyhjennä
  byId('list-clear').hidden = filter.query === '' && filter.tags.length === 0 && filter.category === null; // also clears a field of spaces
  byId('list-count').textContent = countText(results.length, isFiltering(filter));
  const badge = byId('list-filter-badge');
  badge.textContent = String(filterBadge(filter));
  badge.hidden = filterBadge(filter) === 0;
  for (const order of ORDERS) byId(`list-order-${order}`).setAttribute('aria-pressed', String(filter.order === order));
  for (const choice of VIEWS) byId(`list-view-${choice}`).setAttribute('aria-pressed', String(view === choice));
  for (const button of byId('list-categories').querySelectorAll<HTMLButtonElement>('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.category === (filter.category ?? '')));
  }

  // HS-05: the selected tags above the list, each removable on its own.
  const selected = byId('list-selected-tags');
  selected.replaceChildren(
    ...filter.tags.map((tag) => {
      const button = tagButton(`${tag} ×`, `Poista tagisuodatin ${tag}`, () => update(removeTag(filter, tag)));
      button.classList.add('removable');
      return button;
    }),
  );

  // HS-08: every tag by its use in all recipes, with the counts (decisions 0006, 0009).
  const choices = tagChoices(all, filter.tags);
  byId('list-tag-none').hidden = choices.length > 0;
  byId('list-tag-menu').replaceChildren(
    ...choices.map(({ tag, count, selected: on }) => {
      const button = tagButton(tag, `${tag}, ${countText(count, false)}`, () => update(toggleTag(filter, tag)));
      button.setAttribute('aria-pressed', String(on));
      button.append(element('span', String(count), 'chip-count'));
      return button;
    }),
  );
  byId<HTMLButtonElement>('filter-clear').disabled = filter.tags.length === 0;
  byId('filter-done').textContent = showText(results.length);
}

function renderResults(): void {
  const list = byId<HTMLUListElement>('recipe-list');
  const tools = byId('list-tools');
  list.className = `cards ${view}`;
  if (shown === null) {
    tools.hidden = true;
    return void list.replaceChildren();
  }
  const { state, loader: thumbs, favorites } = shown;
  thumbs.reset(); // the old cards are about to go

  if (state.status === 'loading' || state.recipes.size === 0) {
    tools.hidden = true;
    if (state.status === 'ready') list.replaceChildren(element('li', 'Ei vielä reseptejä. Lisää ensimmäinen +-painikkeella.', 'empty'));
    else list.replaceChildren(...(state.error === null ? [element('li', 'Ladataan reseptejä…', 'empty')] : []));
    return;
  }

  tools.hidden = false;
  const results = searchRecipes(recipeIndex(state.recipes), filter);
  renderTools([...state.recipes.values()], results);
  if (results.length === 0) {
    list.replaceChildren(element('li', 'Ei osumia. Kokeile toista hakusanaa tai poista suodattimia.', 'empty'));
    return;
  }
  keepHeartFocus(list, () => list.replaceChildren(...results.map((recipe) => recipeCard(recipe, thumbs, view, favorites))));
}

const REFRESHING_TEXT = 'Päivitetään…';
/** True while a refresh runs: a pull meanwhile must not replace or clear its notice. */
let refreshing = false;

/** VR-04: pulling Koti, Reseptit or Suosikit down at its top refreshes the recipes (src/core/pull-gesture.ts). */
export function setupPullToRefresh(isActive: () => boolean, refresh: () => void): void {
  const indicator = byId('pull-indicator');
  const gesture = createPullGesture();

  const clear = (): void => {
    indicator.textContent = '';
    indicator.style.height = '';
  };

  document.addEventListener(
    'touchstart',
    (event) => {
      if (isActive() && window.scrollY <= 0 && event.touches.length === 1) gesture.start(event.touches[0]!.clientX, event.touches[0]!.clientY);
      else gesture.cancel();
    },
    { passive: true },
  );
  document.addEventListener(
    'touchmove',
    (event) => {
      const touch = event.touches[0];
      const distance = touch && event.touches.length === 1 ? gesture.move(touch.clientX, touch.clientY, window.scrollY <= 0) : (gesture.cancel(), null);
      if (refreshing) return;
      if (distance === null || distance === 0) {
        clear();
        return;
      }
      indicator.style.height = `${Math.min(distance, PULL_DISTANCE) / 2}px`;
      indicator.textContent = distance >= PULL_DISTANCE ? 'Päivitä vapauttamalla' : 'Vedä alas päivittääksesi';
    },
    { passive: true },
  );
  document.addEventListener('touchend', () => {
    const pulled = gesture.end();
    if (!refreshing) clear();
    if (pulled) refresh();
  });
  document.addEventListener('touchcancel', () => {
    gesture.cancel();
    if (!refreshing) clear();
  });
}

/** Shows that a refresh is running (pull or return to the app). */
export function showRefreshing(running: boolean): void {
  const indicator = byId('pull-indicator');
  if (running) {
    indicator.style.height = '';
    indicator.textContent = REFRESHING_TEXT;
  } else if (refreshing) indicator.textContent = '';
  refreshing = running;
}
