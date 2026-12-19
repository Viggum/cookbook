/**
 * One recipe (VR-05–VR-07, V6): the photo from edge to edge with the back,
 * favourite (VR-24) and edit buttons on it (or the initial tile when there is no photo), the name,
 * category and tags, the time and the servings stepper with scaling, ingredients by group with the
 * amounts in their own column, numbered steps, source and who changed it
 * last. All recipe text is set as text, never HTML (TS-05).
 */
import { servingsWord } from '../core/card.ts';
import { categoryName } from '../core/categories.ts';
import { instructionSteps, SERVINGS_MAX, SERVINGS_MIN, sourceLink, type Recipe } from '../core/recipe.ts';
import { scaleIngredientParts } from '../core/scale.ts';
import { hashes } from '../router.ts';
import type { ImageUrls } from '../state/image-cache.ts';
import type { StoreState } from '../state/store.ts';
import { cookTime, heartButton, keepHeartFocus, recipeTile, type Favorites } from './cards.ts';
import { byId, element, formatTime, icon } from './dom.ts';

/** Chosen servings, kept while the same recipe stays open (VR-06: never stored). */
let shown: { id: string; servings: number } | null = null;

function clampServings(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(SERVINGS_MAX, Math.max(SERVINGS_MIN, Math.round(value)));
}

function roundLink(iconName: string, label: string, href: string): HTMLAnchorElement {
  const link = element('a', '', 'round-button');
  link.href = href;
  link.setAttribute('aria-label', label);
  link.append(icon(iconName));
  return link;
}

/** VR-06: − and + buttons, or a typed number; "Alkuperäinen" returns to the recipe's own servings. */
function servingsControl(recipe: Recipe, servings: number, onChange: (servings: number) => void): HTMLElement {
  const row = element('div', '', 'facts');
  const stepper = element('div', '', 'stepper');
  const minus = element('button', '−');
  const plus = element('button', '+');
  const label = element('label');
  const input = element('input');
  minus.type = plus.type = 'button';
  minus.setAttribute('aria-label', 'Vähemmän annoksia');
  plus.setAttribute('aria-label', 'Enemmän annoksia');
  input.id = 'servings-input';
  input.type = 'text';
  input.inputMode = 'numeric';
  input.value = String(servings);
  input.className = 'servings-input';
  minus.disabled = servings <= SERVINGS_MIN;
  plus.disabled = servings >= SERVINGS_MAX;
  minus.addEventListener('click', () => onChange(clampServings(servings - 1, servings)));
  plus.addEventListener('click', () => onChange(clampServings(servings + 1, servings)));
  input.addEventListener('change', () => onChange(clampServings(Number(input.value.replace(',', '.')), servings)));
  label.append(input, servingsWord(servings));
  stepper.append(minus, label, plus);
  row.append(stepper);
  if (servings !== recipe.servings) {
    const reset = element('button', `Alkuperäinen (${recipe.servings})`, 'link');
    reset.type = 'button';
    reset.addEventListener('click', () => onChange(recipe.servings));
    row.append(reset);
  }
  return row;
}

function ingredientList(recipe: Recipe, servings: number): HTMLElement {
  const panel = element('section', '', 'panel');
  panel.append(element('h2', 'Ainekset'));
  let list: HTMLUListElement | null = null;
  for (const line of recipe.ingredients) {
    if (line.heading) {
      panel.append(element('h3', line.group));
      list = null;
      continue;
    }
    if (!list) {
      list = element('ul', '', 'ingredients');
      panel.append(list);
    }
    const { amount, text } = scaleIngredientParts(line, recipe.servings, servings);
    const item = element('li');
    item.append(element('span', amount, 'amount'), element('span', text)); // no amount: the column stays empty
    list.append(item);
  }
  if (recipe.ingredients.length === 0) panel.append(element('p', 'Ei aineksia.', 'muted'));
  return panel;
}

/** The full-size image (EV-05: from the device when it is there). */
function hero(recipe: Recipe, images: ImageUrls, backHash: string, favorites: Favorites): HTMLElement {
  const box = element('div', '', recipe.image ? 'hero' : 'hero no-photo');
  if (recipe.image) {
    const image = element('img');
    image.alt = recipe.title;
    box.append(image);
    const path = recipe.image.imagePath;
    const ready = images.peek(path);
    if (ready) image.src = ready;
    else {
      images
        .load(path)
        .then((url) => (image.src = url))
        .catch(() => image.replaceWith(element('p', 'Kuvaa ei voitu ladata. Se näkyy, kun yhteys toimii.', 'hero-message muted')));
    }
  } else {
    box.append(recipeTile(recipe));
  }
  const bar = element('div', '', 'hero-bar');
  const actions = element('div', '', 'hero-actions');
  actions.append(heartButton(recipe.id, favorites, 'Suosikki', 'round-button heart-round'), roundLink('edit', 'Muokkaa', hashes.edit(recipe.id)));
  bar.append(roundLink('back', 'Takaisin', backHash), actions);
  box.append(bar);
  return box;
}

function metaLine(label: string, who: string | undefined, when: string): HTMLElement {
  return element('p', `${label}: ${who ?? 'tuntematon'}, ${formatTime(when)}`, 'muted recipe-meta');
}

/** What the view shows; a background refresh that changes none of it leaves the page (and a half-typed servings value) alone. */
let rendered = '';

function signature(state: StoreState, id: string, recipe: Recipe | undefined, backHash: string): string {
  const names = [...state.names].map(([key, name]) => `${key}=${name}`).join(',');
  const favorite = state.favorites.has(id);
  return JSON.stringify([id, recipe?.updatedAt ?? null, recipe?.image?.imagePath ?? null, state.status, state.error, names, shown?.id === id ? shown.servings : null, backHash, favorite]);
}

/** backHash: the tab the recipe was opened from (Koti, Reseptit or Suosikit). */
export function renderRecipe(state: StoreState, id: string, images: ImageUrls, backHash: string, favorites: Favorites): void {
  const content = byId('recipe-content');
  const recipe = state.recipes.get(id);
  const now = signature(state, id, recipe, backHash);
  if (now === rendered) return;
  rendered = now;
  keepHeartFocus(content, () => draw(content, state, id, recipe, images, backHash, favorites));
}

function draw(content: HTMLElement, state: StoreState, id: string, recipe: Recipe | undefined, images: ImageUrls, backHash: string, favorites: Favorites): void {
  content.replaceChildren();

  if (!recipe) {
    const head = element('div', '', 'recipe-head plain');
    const text = state.status === 'loading' ? (state.error ?? 'Ladataan…') : 'Reseptiä ei löytynyt. Toinen käyttäjä on voinut poistaa sen.';
    const back = element('a', '‹ Takaisin', 'back');
    back.href = backHash;
    head.append(back, element('p', text, 'card'));
    content.append(head);
    return;
  }

  if (shown?.id !== id) shown = { id, servings: recipe.servings };
  const rerender = (servings: number): void => {
    shown = { id, servings };
    renderRecipe(state, id, images, backHash, favorites);
  };

  const head = element('div', '', 'recipe-head');
  head.append(element('h1', recipe.title, 'recipe-title'));
  // VR-23: the category first, then the tags ("Keitot · arki, kala").
  const kinds = [categoryName(recipe.category), recipe.tags.join(', ')].filter((text) => text !== null && text !== '');
  if (kinds.length > 0) head.append(element('p', kinds.join(' · '), 'recipe-tags'));
  const facts = servingsControl(recipe, shown.servings, rerender);
  if (recipe.totalMinutes !== null) facts.prepend(cookTime(recipe.totalMinutes)); // VR-22
  head.append(facts);
  content.append(hero(recipe, images, backHash, favorites), head, ingredientList(recipe, shown.servings));

  const steps = instructionSteps(recipe.instructions);
  if (steps.length > 0) {
    const panel = element('section', '', 'panel');
    const list = element('ol', '', 'steps');
    for (const step of steps) list.append(element('li', step));
    panel.append(element('h2', 'Ohje'), list);
    content.append(panel);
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
    content.append(source);
  }
  content.append(metaLine('Lisännyt', state.names.get(recipe.createdBy), recipe.createdAt));
  if (recipe.updatedAt !== recipe.createdAt) content.append(metaLine('Muokannut viimeksi', state.names.get(recipe.updatedBy), recipe.updatedAt));
}
