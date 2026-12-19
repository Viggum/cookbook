/**
 * One recipe (VR-05, VR-06): image, name, servings with scaling, ingredients
 * by group, numbered steps, tags, source and who changed it last. Screen wake
 * lock (VR-07) in V5. All recipe text is set as text, never HTML (TS-05).
 */
import { instructionSteps, SERVINGS_MAX, SERVINGS_MIN, sourceLink, type Recipe } from '../core/recipe.ts';
import { scaleIngredientLine } from '../core/scale.ts';
import { hashes } from '../router.ts';
import type { ImageUrls } from '../state/image-cache.ts';
import type { StoreState } from '../state/store.ts';
import { byId, element, formatTime } from './dom.ts';

/** Chosen servings, kept while the same recipe stays open (VR-06: never stored). */
let shown: { id: string; servings: number } | null = null;

function clampServings(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(SERVINGS_MAX, Math.max(SERVINGS_MIN, Math.round(value)));
}

function servingsControl(recipe: Recipe, servings: number, onChange: (servings: number) => void): HTMLElement {
  const row = element('div', '', 'servings');
  const label = element('label', 'Annokset', 'servings-label');
  const minus = element('button', '−', 'round');
  const plus = element('button', '+', 'round');
  const input = element('input');
  input.id = 'servings-input';
  label.htmlFor = input.id;
  minus.type = plus.type = 'button';
  minus.setAttribute('aria-label', 'Vähemmän annoksia');
  plus.setAttribute('aria-label', 'Enemmän annoksia');
  input.type = 'text';
  input.inputMode = 'numeric';
  input.value = String(servings);
  input.className = 'servings-input';
  minus.disabled = servings <= SERVINGS_MIN;
  plus.disabled = servings >= SERVINGS_MAX;
  minus.addEventListener('click', () => onChange(clampServings(servings - 1, servings)));
  plus.addEventListener('click', () => onChange(clampServings(servings + 1, servings)));
  input.addEventListener('change', () => onChange(clampServings(Number(input.value.replace(',', '.')), servings)));
  row.append(label, minus, input, plus);
  if (servings !== recipe.servings) {
    const reset = element('button', `Alkuperäinen (${recipe.servings})`, 'link');
    reset.type = 'button';
    reset.addEventListener('click', () => onChange(recipe.servings));
    row.append(reset);
  }
  return row;
}

function ingredientList(recipe: Recipe, servings: number): HTMLElement {
  const box = element('div', '', 'stack');
  let list: HTMLUListElement | null = null;
  for (const line of recipe.ingredients) {
    if (line.heading) {
      box.append(element('h3', line.group, 'group-heading'));
      list = null;
      continue;
    }
    if (!list) {
      list = element('ul', '', 'ingredients recipe-text');
      box.append(list);
    }
    list.append(element('li', scaleIngredientLine(line, recipe.servings, servings)));
  }
  if (recipe.ingredients.length === 0) box.append(element('p', 'Ei aineksia.', 'muted'));
  return box;
}

/** The full-size image (EV-05: from the device when it is there). */
function recipeImage(recipe: Recipe, images: ImageUrls): HTMLElement {
  const box = element('div', '', 'recipe-image');
  const image = element('img');
  image.alt = recipe.title;
  box.append(image);
  const path = recipe.image!.imagePath;
  const ready = images.peek(path);
  if (ready) image.src = ready;
  else {
    images
      .load(path)
      .then((url) => (image.src = url))
      .catch(() => box.replaceChildren(element('p', 'Kuvaa ei voitu ladata. Se näkyy, kun yhteys toimii.', 'muted')));
  }
  return box;
}

function metaLine(label: string, who: string | undefined, when: string): HTMLElement {
  return element('p', `${label}: ${who ?? 'tuntematon'}, ${formatTime(when)}`, 'muted');
}

/** What the view shows; a background refresh that changes none of it leaves the page (and a half-typed servings value) alone. */
let rendered = '';

function signature(state: StoreState, id: string, recipe: Recipe | undefined): string {
  const names = [...state.names].map(([key, name]) => `${key}=${name}`).join(',');
  return JSON.stringify([id, recipe?.updatedAt ?? null, recipe?.image?.imagePath ?? null, state.status, state.error, names, shown?.id === id ? shown.servings : null]);
}

export function renderRecipe(state: StoreState, id: string, images: ImageUrls): void {
  const content = byId('recipe-content');
  const edit = byId<HTMLAnchorElement>('recipe-edit');
  const recipe = state.recipes.get(id);
  const now = signature(state, id, recipe);
  if (now === rendered) return;
  rendered = now;
  content.replaceChildren();
  edit.hidden = recipe === undefined;
  edit.href = hashes.edit(id);

  if (!recipe) {
    const text = state.status === 'loading' ? (state.error ?? 'Ladataan…') : 'Reseptiä ei löytynyt. Toinen käyttäjä on voinut poistaa sen.';
    content.append(element('p', text, 'card'));
    return;
  }

  if (shown?.id !== id) shown = { id, servings: recipe.servings };
  const rerender = (servings: number): void => {
    shown = { id, servings };
    renderRecipe(state, id, images);
  };

  if (recipe.image) content.append(recipeImage(recipe, images));
  content.append(element('h1', recipe.title), servingsControl(recipe, shown.servings, rerender));

  const ingredients = element('section', '', 'card stack');
  ingredients.append(element('h2', 'Ainekset', 'section-heading'), ingredientList(recipe, shown.servings));
  content.append(ingredients);

  const steps = instructionSteps(recipe.instructions);
  if (steps.length > 0) {
    const section = element('section', '', 'card stack');
    const list = element('ol', '', 'steps recipe-text');
    for (const step of steps) list.append(element('li', step));
    section.append(element('h2', 'Ohje', 'section-heading'), list);
    content.append(section);
  }

  const details = element('section', '', 'card stack');
  if (recipe.tags.length > 0) {
    const tags = element('div', '', 'chips');
    for (const tag of recipe.tags) tags.append(element('span', tag, 'chip'));
    details.append(tags);
  }
  if (recipe.source !== null) {
    const source = element('p', 'Lähde: ', 'recipe-source');
    const url = sourceLink(recipe.source);
    if (url) {
      const link = element('a', recipe.source);
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      source.append(link);
    } else {
      source.append(recipe.source);
    }
    details.append(source);
  }
  details.append(metaLine('Lisännyt', state.names.get(recipe.createdBy), recipe.createdAt));
  if (recipe.updatedAt !== recipe.createdAt) details.append(metaLine('Muokannut viimeksi', state.names.get(recipe.updatedBy), recipe.updatedAt));
  content.append(details);
}
