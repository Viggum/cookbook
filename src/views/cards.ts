/**
 * Recipe cards (VR-03, V6): a grid card (picture on top) and a list row
 * (small picture beside the text). A recipe without a photo shows its initial
 * on its category's tint. Every card has the user's favourite heart (VR-24).
 * Thumbnails load only when their card comes near the screen (EV-05). All
 * recipe text is set as text (TS-05).
 */
import { cardTagLine, servingsText, titleInitial } from '../core/card.ts';
import { categoryName } from '../core/categories.ts';
import { formatCookTime } from '../core/cook-time.ts';
import type { Recipe } from '../core/recipe.ts';
import { hashes } from '../router.ts';
import type { ImageUrls } from '../state/image-cache.ts';
import type { ListView } from '../state/preferences.ts';
import { element, icon } from './dom.ts';

/** The user's favourites as the hearts show them, and what a tap does (VR-24). */
export interface Favorites {
  has(id: string): boolean;
  toggle(id: string): void;
}

/** EV-05: a thumbnail starts loading when its card is within this distance of the screen. */
const LOAD_MARGIN = '300px 0px';

/** Lazy thumbnails of one container; reset() before its cards are replaced. */
export interface ThumbLoader {
  thumbs: ImageUrls;
  box(path: string): HTMLElement;
  reset(): void;
}

export function createThumbLoader(thumbs: ImageUrls): ThumbLoader {
  let observer: IntersectionObserver | null = null;
  const waiting = new WeakMap<Element, () => void>();
  return {
    thumbs,
    /** Loads the thumbnail into the box when the box comes near the screen (a hidden view loads nothing). */
    box(path) {
      const box = element('span', '', 'media');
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
          .catch(() => box.classList.add('failed')); // stays an empty box; tried again when the cards are drawn next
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
    },
    reset() {
      observer?.disconnect();
    },
  };
}

/** The picture of a recipe without a photo: the initial in large serif on its category's tint, with the category's name (decision 0008). */
export function recipeTile(recipe: Recipe): HTMLElement {
  const tile = element('span', '', 'tile');
  const name = categoryName(recipe.category);
  if (name !== null) tile.dataset.category = recipe.category!; // the tint (src/app.css)
  const letter = element('span', titleInitial(recipe.title), 'tile-letter');
  letter.setAttribute('aria-hidden', 'true'); // the title is read anyway; the letter alone is noise
  tile.append(element('span', name ?? '', 'tile-category'), letter);
  return tile;
}

/** VR-22: the clock and the time; a screen reader hears "valmistusaika 1 h 30 min". */
export function cookTime(minutes: number): HTMLElement {
  const time = element('span', '', 'cook-time');
  time.append(icon('clock'), element('span', 'valmistusaika ', 'visually-hidden'), formatCookTime(minutes));
  return time;
}

function picture(recipe: Recipe, loader: ThumbLoader): HTMLElement {
  if (recipe.image) return loader.box(recipe.image.thumbPath);
  const box = element('span', '', 'media');
  box.append(recipeTile(recipe));
  return box;
}

function meta(recipe: Recipe): HTMLElement {
  const line = element('span', '', 'meta');
  if (recipe.totalMinutes !== null) line.append(cookTime(recipe.totalMinutes)); // VR-22: no time, nothing shown
  const servings = element('span');
  const number = element('span', String(recipe.servings));
  number.setAttribute('aria-hidden', 'true');
  // A screen reader reads "4 annosta"; the screen shows the people icon and the number.
  servings.append(icon('people'), number, element('span', servingsText(recipe.servings), 'visually-hidden'));
  line.append(servings);
  return line;
}

/**
 * The heart (VR-24): a toggle button, pressed when the recipe is a favourite.
 * Its name stays the same when it is pressed (VoiceOver reads "valittu").
 */
export function heartButton(recipeId: string, favorites: Favorites, label: string, className: string): HTMLButtonElement {
  const button = element('button', '', className);
  button.type = 'button';
  button.dataset.favorite = recipeId;
  button.setAttribute('aria-pressed', String(favorites.has(recipeId)));
  button.setAttribute('aria-label', label);
  const bubble = element('span');
  bubble.append(icon('heart'));
  button.append(bubble);
  button.addEventListener('click', () => favorites.toggle(recipeId));
  return button;
}

/**
 * One recipe as a grid card or a list row; the whole card opens the recipe.
 * The heart sits beside the link, not in it (a button inside a link is not allowed).
 */
export function recipeCard(recipe: Recipe, loader: ThumbLoader, view: ListView, favorites: Favorites): HTMLLIElement {
  const link = element('a', '', view === 'grid' ? 'recipe-card' : 'recipe-row');
  link.href = hashes.recipe(recipe.id);
  const body = element('span', '', 'card-body');
  body.append(element('span', recipe.title, 'card-title'), meta(recipe), element('span', cardTagLine(recipe.tags), 'card-tags'));
  link.append(picture(recipe, loader), body);
  const item = element('li');
  item.append(link, heartButton(recipe.id, favorites, `Suosikki: ${recipe.title}`, 'heart'));
  return item;
}

/**
 * Draws cards again without losing the focus of a heart: a tap redraws the
 * cards, and VoiceOver or the keyboard would otherwise lose its place. The
 * same recipe can be on Koti twice, so the n-th heart of the recipe gets it
 * back. When its card went away (unmarked on Suosikit or in Koti's favourites),
 * the heart that took its place gets the focus.
 */
export function keepHeartFocus(container: HTMLElement, redraw: () => void): void {
  const active = document.activeElement;
  const id = active instanceof HTMLElement && container.contains(active) ? active.dataset.favorite : undefined;
  if (id === undefined) return void redraw();
  const all = (): HTMLElement[] => [...container.querySelectorAll<HTMLElement>('[data-favorite]')];
  const before = all();
  const position = before.indexOf(active as HTMLElement);
  const same = before.filter((heart) => heart.dataset.favorite === id);
  const nth = same.indexOf(active as HTMLElement);
  redraw();
  const after = all();
  const again = after.filter((heart) => heart.dataset.favorite === id);
  if (again.length === same.length) again[nth]?.focus();
  else after[Math.min(position, after.length - 1)]?.focus();
}
