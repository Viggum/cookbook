/**
 * Recipe cards (VR-03, V6): a grid card (picture on top) and a list row
 * (small picture beside the text). A recipe without a photo shows its initial
 * on its category's tint. Thumbnails load only when their card comes near the
 * screen (EV-05). All recipe text is set as text (TS-05).
 */
import { cardTagLine, servingsText, titleInitial } from '../core/card.ts';
import type { Recipe } from '../core/recipe.ts';
import { hashes } from '../router.ts';
import type { ImageUrls } from '../state/image-cache.ts';
import type { ListView } from '../state/preferences.ts';
import { element, icon } from './dom.ts';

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

/** The picture of a recipe without a photo: the initial in large serif (decision 0008); V8 adds the category name and tint. */
export function recipeTile(recipe: Recipe): HTMLElement {
  const tile = element('span', '', 'tile');
  tile.append(element('span', '', 'tile-category'), element('span', titleInitial(recipe.title), 'tile-letter'));
  return tile;
}

function picture(recipe: Recipe, loader: ThumbLoader): HTMLElement {
  if (recipe.image) return loader.box(recipe.image.thumbPath);
  const box = element('span', '', 'media');
  box.append(recipeTile(recipe));
  return box;
}

function meta(recipe: Recipe): HTMLElement {
  const line = element('span', '', 'meta');
  const servings = element('span');
  const number = element('span', String(recipe.servings));
  number.setAttribute('aria-hidden', 'true');
  // A screen reader reads "4 annosta"; the screen shows the people icon and the number.
  servings.append(icon('people'), number, element('span', servingsText(recipe.servings), 'visually-hidden'));
  line.append(servings);
  return line;
}

/** One recipe as a grid card or a list row; the whole card opens the recipe. */
export function recipeCard(recipe: Recipe, loader: ThumbLoader, view: ListView): HTMLLIElement {
  const link = element('a', '', view === 'grid' ? 'recipe-card' : 'recipe-row');
  link.href = hashes.recipe(recipe.id);
  const body = element('span', '', 'card-body');
  body.append(element('span', recipe.title, 'card-title'), meta(recipe), element('span', cardTagLine(recipe.tags), 'card-tags'));
  link.append(picture(recipe, loader), body);
  const item = element('li');
  item.append(link);
  return item;
}
