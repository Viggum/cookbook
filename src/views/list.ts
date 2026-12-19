/**
 * The recipe list (VR-03, VR-04): newest first, thumbnail, name and tags.
 * Thumbnails load only when their card comes near the screen (EV-05).
 * Search, tag filter and the order choice come in V4.
 */
import { buildSearchIndex, searchRecipes } from '../core/search.ts';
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
  const list = byId<HTMLUListElement>('recipe-list');
  notices.replaceChildren();

  // VR-16: an edit that was not saved, e.g. because iOS closed the app.
  for (const draft of drafts) {
    const name = draft.form.title.trim() || 'nimetön resepti';
    const hash = draft.recipeId === NEW_RECIPE ? hashes.newRecipe : hashes.edit(draft.recipeId);
    notices.append(notice(`Tallentamaton ${draft.recipeId === NEW_RECIPE ? 'uusi resepti' : 'muokkaus'}: ${name}`, 'Jatka', () => location.assign(hash)));
  }

  // VR-19: an error is shown as an error, never as an empty list.
  if (state.error !== null) {
    const shown = state.status === 'ready' ? `${state.error} Lista voi olla vanhentunut.` : state.error;
    notices.append(notice(shown, 'Yritä uudelleen', actions.refresh, true));
  }

  observer?.disconnect(); // the old cards are about to go
  list.replaceChildren();
  if (state.status === 'loading') {
    if (state.error === null) list.append(element('li', 'Ladataan reseptejä…', 'muted'));
    return;
  }
  const recipes = searchRecipes(buildSearchIndex([...state.recipes.values()]), { query: '', tags: [], order: 'newest' });
  if (recipes.length === 0) {
    list.append(element('li', 'Ei vielä reseptejä. Lisää ensimmäinen yllä olevalla painikkeella.', 'muted empty'));
    return;
  }
  for (const recipe of recipes) {
    const link = element('a', '', 'recipe-card');
    link.href = hashes.recipe(recipe.id);
    const text = element('span', '', 'recipe-card-text');
    text.append(element('span', recipe.title, 'recipe-card-title'));
    if (recipe.tags.length > 0) {
      const tags = element('span', '', 'chips small');
      for (const tag of recipe.tags) tags.append(element('span', tag, 'chip'));
      text.append(tags);
    }
    link.append(recipe.image ? thumbnail(recipe.image.thumbPath, actions.thumbs) : element('span', '', 'thumb empty'), text);
    const item = element('li');
    item.append(link);
    list.append(item);
  }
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
