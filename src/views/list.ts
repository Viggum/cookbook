/**
 * The Reseptit tab (VR-03, VR-04, A6): search with the filter button, the
 * categories (HS-10), the selected tags, the number of hits, grid or list,
 * and the cards. Order and
 * tags with their counts are in the filter sheet (V6, decision 0009); there,
 * Muokkaa removes a tag from every recipe (VR-17, decision 0013). The
 * search state stays in memory while the app runs, so it is there when the
 * user comes back from a recipe or another tab (HS-09).
 */
import { CATEGORIES } from '../core/categories.ts';
import { createPullGesture, PULL_DISTANCE } from '../core/pull-gesture.ts';
import {
  canSelect,
  chooseCategory,
  clearFilter,
  countText,
  EMPTY_FILTER,
  filterBadge,
  isFiltering,
  removeTag,
  removeTagQuestion,
  showText,
  tagChoices,
  toggleTag,
  type ListFilter,
  type TagChoice,
} from '../core/list-filter.ts';
import type { Recipe } from '../core/recipe.ts';
import { searchRecipes, type SortOrder } from '../core/search.ts';
import type { Draft } from '../state/drafts.ts';
import type { ImageUrls } from '../state/image-cache.ts';
import { readView, saveView, type ListView } from '../state/preferences.ts';
import type { StoreState } from '../state/store.ts';
import { createThumbLoader, keepHeartFocus, recipeCard, type Favorites, type ThumbLoader } from './cards.ts';
import { ask, byId, element } from './dom.ts';
import { renderNotices } from './notices.ts';
import { recipeIndex } from './recipe-index.ts';

export interface ListActions {
  refresh(): void;
  thumbs: ImageUrls;
  favorites: Favorites;
}

export interface TagActions {
  /** VR-17: removes the tag from every recipe; resolves once the store has the changed recipes. */
  removeTag(tag: string): Promise<void>;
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
/** VR-17 (decision 0013): the sheet's Muokkaa mode; a tag tap then asks to remove the tag. Ends when the sheet closes. */
let editingTags = false;
/** A removal is being stored: the tag buttons wait. */
let removingTag = false;
let tagActions: TagActions | null = null;
/** Bumped on sign-out: a removal that ends after it writes nothing on the next user's sheet. */
let session = 0;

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
export function setupListFilter(actions: TagActions): void {
  tagActions = actions;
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
  byId('tag-edit').addEventListener('click', () => {
    editingTags = !editingTags;
    byId('tag-edit-error').textContent = '';
    renderResults();
  });
  // Muokkaa never stays on: the next opening of the sheet filters again.
  sheet.addEventListener('close', () => {
    if (!editingTags) return;
    editingTags = false;
    byId('tag-edit-error').textContent = '';
    renderResults();
  });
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
  session += 1;
  filter = EMPTY_FILTER;
  shown = null;
  editingTags = false;
  byId('tag-edit-error').textContent = '';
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

  // HS-08: every tag in the order of its use in all recipes, counted from the shown ones (decisions 0006, 0009, 0013).
  const choices = tagChoices(all, results, filter.tags);
  if (choices.length === 0) editingTags = false;
  const edit = byId<HTMLButtonElement>('tag-edit');
  edit.hidden = choices.length === 0;
  edit.disabled = removingTag;
  edit.textContent = editingTags ? 'Valmis' : 'Muokkaa';
  byId('tag-edit-hint').hidden = !editingTags;
  byId('list-tag-none').hidden = choices.length > 0;
  byId('list-tag-menu').replaceChildren(...choices.map((choice) => (editingTags ? removalButton(choice) : choiceButton(choice))));
  byId<HTMLButtonElement>('filter-clear').disabled = filter.tags.length === 0;
  byId('filter-done').textContent = showText(results.length);
}

/** HS-05, HS-08: selects or unselects; a tag no shown recipe has is dimmed and cannot be selected (decision 0013). */
function choiceButton(choice: TagChoice): HTMLButtonElement {
  const { tag, count, selected } = choice;
  const button = tagButton(tag, `${tag}, ${countText(count, false)}`, () => update(toggleTag(filter, tag)));
  button.setAttribute('aria-pressed', String(selected));
  button.disabled = !canSelect(choice);
  button.append(element('span', String(count), 'chip-count'));
  return button;
}

/** VR-17: shows how many recipes the removal changes, and asks before removing. */
function removalButton({ tag, total }: TagChoice): HTMLButtonElement {
  const button = tagButton(tag, `Poista tagi ${tag} kaikista resepteistä, ${countText(total, false)}`, () => void confirmRemoval(tag, total));
  button.classList.add('deletable');
  button.disabled = removingTag;
  const remove = element('span', '×', 'chip-remove');
  remove.setAttribute('aria-hidden', 'true');
  button.append(element('span', String(total), 'chip-count'), remove);
  return button;
}

async function confirmRemoval(tag: string, total: number): Promise<void> {
  if (removingTag || tagActions === null) return;
  if (!(await ask(removeTagQuestion(tag, total), 'Poista tagi', 'Peruuta', true))) return;
  const error = byId('tag-edit-error');
  const started = session;
  error.textContent = '';
  removingTag = true;
  renderResults();
  try {
    await tagActions.removeTag(tag);
    if (started === session) filter = removeTag(filter, tag); // a removed tag no longer limits the list
  } catch (failure) {
    if (started === session) error.textContent = `Tagia ei poistettu. ${failure instanceof Error ? failure.message : String(failure)}`;
  } finally {
    removingTag = false;
    renderResults();
    // The tag buttons were drawn again: keep the focus in the sheet (VoiceOver, keyboard).
    const sheet = byId<HTMLDialogElement>('filter-sheet');
    if (started === session && sheet.open) byId('tag-edit').focus();
  }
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
