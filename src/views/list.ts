/**
 * The recipe list (VR-03, VR-04): thumbnail, name and tags, with search, tag
 * filter and the order choice (A6). Thumbnails load only when their card comes
 * near the screen (EV-05). The search state stays in memory while the app
 * runs, so it is there when the user comes back from a recipe (HS-09).
 */
import { addTag, clearFilter, countText, createIndexCache, EMPTY_FILTER, isFiltering, removeTag, tagMenu, type ListFilter } from '../core/list-filter.ts';
import type { Recipe } from '../core/recipe.ts';
import { searchRecipes, type SortOrder } from '../core/search.ts';
import type { Draft } from '../state/drafts.ts';
import { NEW_RECIPE } from '../state/drafts.ts';
import type { ImageUrls } from '../state/image-cache.ts';
import type { StoreState } from '../state/store.ts';
import { hashes } from '../router.ts';
import { byId, element } from './dom.ts';

export interface ListActions {
  refresh(): void;
  thumbs: ImageUrls;
}

/** EV-05: a thumbnail starts loading when its card is within this distance of the screen. */
const LOAD_MARGIN = '300px 0px';
let observer: IntersectionObserver | null = null;
const waiting = new WeakMap<Element, () => void>();

/** Loads the thumbnail into the box when the box comes near the screen (the list is hidden: nothing loads). */
function thumbnail(path: string, thumbs: ImageUrls): HTMLElement {
  const box = element('span', '', 'thumb');
  const image = element('img');
  image.alt = '';
  image.decoding = 'async';
  box.append(image);
  const ready = thumbs.peek(path);
  if (ready) {
    image.src = ready;
    return box;
  }
  waiting.set(box, () => {
    thumbs
      .load(path)
      .then((url) => (image.src = url))
      .catch(() => box.classList.add('failed')); // stays an empty box; tried again when the list is drawn next
  });
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer!.unobserve(entry.target);
        waiting.get(entry.target)?.();
        waiting.delete(entry.target);
      }
    },
    { rootMargin: LOAD_MARGIN },
  );
  observer.observe(box);
  return box;
}

function notice(text: string, buttonText: string, onClick: () => void, alert = false): HTMLElement {
  const card = element('div', '', `card notice stack${alert ? ' alert' : ''}`);
  const button = element('button', buttonText, 'secondary');
  button.type = 'button';
  button.addEventListener('click', onClick);
  card.append(element('p', text), button);
  return card;
}

export function renderList(state: StoreState, drafts: readonly Draft[], actions: ListActions): void {
  const notices = byId('list-notices');
  notices.replaceChildren();

  // VR-16: an edit that was not saved, e.g. because iOS closed the app.
  for (const draft of drafts) {
    const name = draft.form.title.trim() || 'nimetön resepti';
    const hash = draft.recipeId === NEW_RECIPE ? hashes.newRecipe : hashes.edit(draft.recipeId);
    notices.append(notice(`Tallentamaton ${draft.recipeId === NEW_RECIPE ? 'uusi resepti' : 'muokkaus'}: ${name}`, 'Jatka', () => location.assign(hash)));
  }

  // VR-19: an error is shown as an error, never as an empty list.
  if (state.error !== null) {
    const message = state.status === 'ready' ? `${state.error} Lista voi olla vanhentunut.` : state.error;
    notices.append(notice(message, 'Yritä uudelleen', actions.refresh, true));
  }

  shown = { state, thumbs: actions.thumbs };
  renderResults();
}

/** One card of the list: thumbnail, name and tags; the whole card opens the recipe. */
export function recipeCard(recipe: Recipe, thumbs: ImageUrls): HTMLLIElement {
  const link = element('a', '', 'recipe-card');
  link.href = hashes.recipe(recipe.id);
  const text = element('span', '', 'recipe-card-text');
  text.append(element('span', recipe.title, 'recipe-card-title'));
  if (recipe.tags.length > 0) {
    const tags = element('span', '', 'chips small');
    for (const tag of recipe.tags) tags.append(element('span', tag, 'chip'));
    text.append(tags);
  }
  link.append(recipe.image ? thumbnail(recipe.image.thumbPath, thumbs) : element('span', '', 'thumb empty'), text);
  const item = element('li');
  item.append(link);
  return item;
}

/* --- Search and tag filter (A6) --- */

let filter: ListFilter = EMPTY_FILTER;
/** What renderList drew last: typing redraws only the results from it. */
let shown: { state: StoreState; thumbs: ImageUrls } | null = null;
const indexFor = createIndexCache<Recipe>();
const ORDERS: readonly SortOrder[] = ['newest', 'alphabetical'];

function update(next: ListFilter): void {
  filter = next;
  renderResults();
}

/** Connects the search field and buttons once; HS-07: the list follows every keystroke. */
export function setupListFilter(): void {
  const search = byId<HTMLInputElement>('list-search');
  search.addEventListener('input', () => update({ ...filter, query: search.value }));
  // The search key closes the keyboard; the results are already there.
  search.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    search.blur();
  });
  byId('list-clear').addEventListener('click', () => update(clearFilter(filter)));
  for (const order of ORDERS) byId(`list-order-${order}`).addEventListener('click', () => update({ ...filter, order }));
}

/** After signing out the next user starts from the whole list, newest first. */
export function resetListFilter(): void {
  filter = EMPTY_FILTER;
  shown = null;
  byId<HTMLDetailsElement>('list-tag-box').open = false;
  byId<HTMLInputElement>('list-search').value = '';
  renderResults(); // the previous user's cards leave the page
}

function tagButton(text: string, className: string, label: string, onClick: () => void): HTMLButtonElement {
  const button = element('button', text, `chip ${className}`);
  button.type = 'button';
  button.setAttribute('aria-label', label);
  button.addEventListener('click', onClick);
  return button;
}

function renderTools(all: readonly Recipe[], results: readonly Recipe[]): void {
  const search = byId<HTMLInputElement>('list-search');
  if (search.value !== filter.query) search.value = filter.query; // Tyhjennä
  const filtering = isFiltering(filter);
  byId('list-clear').hidden = filter.query === '' && filter.tags.length === 0; // also clears a field of spaces
  byId('list-count').textContent = countText(results.length, filtering);
  for (const order of ORDERS) byId(`list-order-${order}`).setAttribute('aria-pressed', String(filter.order === order));

  // HS-05: the selected tags above the list, each removable on its own.
  byId('list-selected-tags').replaceChildren(
    ...filter.tags.map((tag) => tagButton(`${tag} ×`, 'removable', `Poista tagisuodatin ${tag}`, () => update(removeTag(filter, tag)))),
  );

  // HS-08: every tag by its use in all recipes, with the counts (decision 0006).
  const menu = tagMenu(all, filter.tags);
  byId('list-tag-box').hidden = menu.length === 0;
  byId('list-tag-menu').replaceChildren(
    ...menu.map(({ tag, count }) => {
      const button = tagButton(tag, 'suggestion', `${tag}, ${countText(count, false)}`, () => update(addTag(filter, tag)));
      button.append(element('span', String(count), 'chip-count'));
      return button;
    }),
  );
}

function renderResults(): void {
  const list = byId<HTMLUListElement>('recipe-list');
  const tools = byId('list-tools');
  observer?.disconnect(); // the old cards are about to go
  if (shown === null) {
    tools.hidden = true;
    return void list.replaceChildren();
  }
  const { state, thumbs } = shown;

  if (state.status === 'loading' || state.recipes.size === 0) {
    tools.hidden = true;
    if (state.status === 'ready') list.replaceChildren(element('li', 'Ei vielä reseptejä. Lisää ensimmäinen yllä olevalla painikkeella.', 'muted empty'));
    else list.replaceChildren(...(state.error === null ? [element('li', 'Ladataan reseptejä…', 'muted')] : []));
    return;
  }

  tools.hidden = false;
  const results = searchRecipes(indexFor(state.recipes), filter);
  renderTools([...state.recipes.values()], results);
  if (results.length === 0) {
    list.replaceChildren(element('li', 'Ei osumia. Kokeile toista hakusanaa tai poista tageja.', 'muted empty'));
    return;
  }
  list.replaceChildren(...results.map((recipe) => recipeCard(recipe, thumbs)));
}

const PULL_DISTANCE = 70; // px; iOS standalone apps have no pull-to-refresh of their own

/** VR-04: pulling the list down at its top refreshes it. */
export function setupPullToRefresh(isActive: () => boolean, refresh: () => void): void {
  const indicator = byId('pull-indicator');
  let startY: number | null = null;
  let distance = 0;

  const reset = (): void => {
    startY = null;
    distance = 0;
    indicator.textContent = '';
    indicator.style.height = '';
  };

  document.addEventListener(
    'touchstart',
    (event) => {
      startY = isActive() && window.scrollY <= 0 && event.touches.length === 1 ? event.touches[0]!.clientY : null;
    },
    { passive: true },
  );
  document.addEventListener(
    'touchmove',
    (event) => {
      if (startY === null) return;
      distance = event.touches[0]!.clientY - startY;
      if (distance <= 0 || window.scrollY > 0) return void (indicator.textContent = '');
      indicator.style.height = `${Math.min(distance, PULL_DISTANCE) / 2}px`;
      indicator.textContent = distance >= PULL_DISTANCE ? 'Päivitä vapauttamalla' : 'Vedä alas päivittääksesi';
    },
    { passive: true },
  );
  document.addEventListener('touchend', () => {
    const pulled = startY !== null && distance >= PULL_DISTANCE;
    reset();
    if (pulled) refresh();
  });
  document.addEventListener('touchcancel', reset);
}

/** Shows that a refresh is running (pull or return to the app). */
export function showRefreshing(refreshing: boolean): void {
  const indicator = byId('pull-indicator');
  if (refreshing) indicator.textContent = 'Päivitetään…';
  else if (indicator.textContent === 'Päivitetään…') indicator.textContent = '';
}
