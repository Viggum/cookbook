/**
 * Adding and editing a recipe (VR-08–VR-17). The form is rendered once when the
 * view opens; every change is kept as a draft on the device (VR-16) until the
 * database confirms the save (EV-01) or the user discards the changes.
 */
import type { ImageApi } from '../backend/images.ts';
import { BackendError, deleteRecipe, saveRecipe, type RecipeApi } from '../backend/recipes.ts';
import { CATEGORIES } from '../core/categories.ts';
import { rowsFromText, textFromRows } from '../core/ingredient-rows.ts';
import { emptyForm, formFromRecipe, recipeInputFromForm, sameForm, uniqueTags, type Recipe, type RecipeForm } from '../core/recipe.ts';
import { tagCounts } from '../core/search.ts';
import { splitTagInput, tagSuggestions } from '../core/tags.ts';
import { hashes } from '../router.ts';
import { loadDraft, NEW_RECIPE, removeDraft, saveDraft } from '../state/drafts.ts';
import type { DraftImages } from '../state/draft-images.ts';
import type { ImageStore, ImageUrls } from '../state/image-cache.ts';
import type { Store } from '../state/store.ts';
import { ask, byId, element } from './dom.ts';
import { closeImage, forgetDraftImage, imageChange, imageChoice, startImage, wireImagePicker } from './edit-image.ts';
import { ingredientRowsText, setIngredientRows, wireIngredientRows } from './edit-ingredients.ts';

/** What the form needs besides the store. */
export interface EditDeps {
  api: RecipeApi;
  images: ImageApi;
  /** Device cache: a just-uploaded image is kept there (EV-05). */
  imageStore: ImageStore;
  fullImages: ImageUrls;
  draftImages: DraftImages;
  newId: () => string;
  /** The tab the form was opened from (Koti or Reseptit): cancelling a new recipe and deleting return there. */
  backHash: () => string;
}

const nameInput = () => byId<HTMLInputElement>('edit-name');
const servingsInput = () => byId<HTMLInputElement>('edit-servings');
const timeInput = () => byId<HTMLInputElement>('edit-time');
const categorySelect = () => byId<HTMLSelectElement>('edit-category');
const instructionsInput = () => byId<HTMLTextAreaElement>('edit-instructions');
const tagInput = () => byId<HTMLInputElement>('edit-tag-input');
const sourceInput = () => byId<HTMLInputElement>('edit-source');

interface Session {
  /** Recipe id, or NEW_RECIPE. */
  key: string;
  original: RecipeForm;
  /** VR-15: updated_at when editing began (kept across a restored draft). */
  baseUpdatedAt: string | null;
  tags: string[];
  saving: boolean;
}

let session: Session | null = null;
let wired = false;

function readForm(): RecipeForm {
  return {
    title: nameInput().value,
    servings: servingsInput().value,
    time: timeInput().value,
    category: categorySelect().value,
    ingredients: ingredientRowsText(),
    instructions: instructionsInput().value,
    tags: [...(session?.tags ?? [])],
    source: sourceInput().value,
    image: imageChoice(),
  };
}

function writeForm(form: RecipeForm): void {
  nameInput().value = form.title;
  servingsInput().value = form.servings;
  timeInput().value = form.time;
  // A draft's category that is not in the list reads as none (the select has no such option).
  categorySelect().value = form.category;
  if (categorySelect().value !== form.category) categorySelect().value = '';
  setIngredientRows(form.ingredients);
  instructionsInput().value = form.instructions;
  sourceInput().value = form.source;
  tagInput().value = '';
}

function renderTags(store: Store): void {
  if (!session) return;
  const chosen = byId('edit-tags');
  chosen.replaceChildren();
  for (const tag of session.tags) {
    const chip = element('button', `${tag} ×`, 'chip removable');
    chip.type = 'button';
    chip.setAttribute('aria-label', `Poista tagi ${tag}`);
    chip.addEventListener('click', () => {
      session!.tags = session!.tags.filter((t) => t !== tag);
      changed(store);
    });
    chosen.append(chip);
  }
  // VR-17: tags in use, most used first, filtered by what is being typed.
  const suggestions = byId('edit-tag-suggestions');
  suggestions.replaceChildren();
  const inUse = tagCounts([...store.state().recipes.values()]);
  for (const tag of tagSuggestions(inUse, tagInput().value, session.tags)) {
    const chip = element('button', `+ ${tag}`, 'chip suggestion');
    chip.type = 'button';
    chip.addEventListener('click', () => {
      session!.tags = uniqueTags([...session!.tags, tag]);
      tagInput().value = '';
      changed(store);
    });
    suggestions.append(chip);
  }
}

/** Takes complete tags out of the tag input ("kana, arki," or Enter). */
function takeTypedTags(store: Store, all: boolean): void {
  if (!session) return;
  const text = all ? `${tagInput().value},` : tagInput().value;
  const { complete, rest } = splitTagInput(text);
  if (complete.length === 0) return;
  session.tags = uniqueTags([...session.tags, ...complete]);
  tagInput().value = rest.trimStart();
  changed(store);
}

/** The draft of a form, text and image, is no longer needed. */
function forgetDraft(key: string): void {
  removeDraft(localStorage, key);
  forgetDraftImage(key);
}

/** Every change: tags and the draft on the device (VR-16). The ingredient rows show their own marks. */
function changed(store: Store): void {
  if (!session) return;
  renderTags(store);
  const form = readForm();
  if (sameForm(form, session.original)) {
    forgetDraft(session.key);
  } else {
    saveDraft(localStorage, { recipeId: session.key, form, baseUpdatedAt: session.baseUpdatedAt, savedAt: new Date().toISOString() });
  }
}

function showErrors(errors: Partial<Record<string, string>>): void {
  for (const span of document.querySelectorAll<HTMLElement>('#edit-form [data-error]')) {
    span.textContent = errors[span.dataset.error ?? ''] ?? '';
  }
}

/** The message sits under the top bar, where Tallenna is (VR-08): scrolled into view. */
function showSaveError(message: string | null): void {
  const box = byId('edit-error');
  box.hidden = message === null;
  box.textContent = message ?? '';
  if (message !== null) window.scrollTo(0, 0);
}

/** VR-16: keeps the typed form on the device after a failed save; true when it is there. */
function keepDraft(current: Session): boolean {
  const form = readForm();
  if (sameForm(form, current.original)) return false;
  return saveDraft(localStorage, { recipeId: current.key, form, baseUpdatedAt: current.baseUpdatedAt, savedAt: new Date().toISOString() });
}

function failureText(message: string, current: Session): string {
  return keepDraft(current) ? `${message} Muutoksesi ovat tallessa tällä laitteella.` : message;
}

/** Nothing in the form can change while a save or delete is on its way. */
function setBusy(busy: boolean): void {
  for (const control of document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | HTMLButtonElement>(
    '#edit-form input, #edit-form textarea, #edit-form select, #edit-form button, #edit-cancel, #edit-save, #edit-discard',
  )) {
    control.disabled = busy;
  }
}

async function leave(target: string): Promise<void> {
  const current = session;
  if (!current || current.saving) return;
  if (!sameForm(readForm(), current.original)) {
    const discard = await ask('Hylätäänkö tallentamattomat muutokset?', 'Hylkää muutokset', 'Jatka muokkausta', true);
    if (!discard || session !== current) return; // the view changed while the question was open
  }
  forgetDraft(current.key);
  session = null;
  closeImage();
  location.replace(target);
}

async function save(deps: EditDeps, store: Store): Promise<void> {
  const change = imageChange();
  if (!session || session.saving || change === null) return;
  takeTypedTags(store, true);
  const { input, errors } = recipeInputFromForm(readForm());
  showErrors(errors);
  if (!input) {
    (errors.title || errors.servings ? nameInput() : timeInput()).scrollIntoView({ block: 'center' });
    return;
  }
  const current = session;
  current.saving = true;
  showSaveError(null);
  const button = byId<HTMLButtonElement>('edit-save');
  setBusy(true);
  button.textContent = 'Tallennetaan…';
  try {
    const target = current.key === NEW_RECIPE || current.baseUpdatedAt === null ? null : { id: current.key, baseUpdatedAt: current.baseUpdatedAt };
    const outcome = await saveRecipe(deps, target, input, change, () =>
      ask(
        'Toinen käyttäjä on muuttanut tai poistanut tämän reseptin sen jälkeen, kun aloitit muokkauksen. Tallennetaanko sinun versiosi hänen muutostensa päälle?',
        'Korvaa toisen muutokset',
        'Peruuta',
        true,
      ),
    );
    if (outcome.status === 'cancelled') {
      showSaveError(failureText('Reseptiä ei tallennettu.', current));
      return;
    }
    const saved = outcome.recipe;
    if (change.kind === 'new' && saved.image) {
      // The uploader already has the files: no download back (EV-05).
      await Promise.all([deps.imageStore.keep(saved.image.imagePath, change.image.full), deps.imageStore.keep(saved.image.thumbPath, change.image.thumb)]);
    }
    store.put(saved);
    forgetDraft(current.key);
    session = null;
    closeImage();
    location.replace(hashes.recipe(saved.id));
  } catch (error) {
    showSaveError(failureText(error instanceof BackendError ? error.message : `Tallennus epäonnistui: ${String(error)}.`, current));
  } finally {
    current.saving = false;
    setBusy(false);
    button.textContent = 'Tallenna';
  }
}

async function removeRecipe(deps: EditDeps, store: Store): Promise<void> {
  const current = session;
  if (!current || current.saving || current.key === NEW_RECIPE) return;
  const title = nameInput().value.trim() || 'resepti';
  const yes = await ask(`Poistetaanko ”${title}”? Poistoa ei voi perua.`, 'Poista', 'Peruuta', true);
  if (!yes || session !== current) return;
  const key = current.key;
  current.saving = true;
  setBusy(true);
  try {
    await deleteRecipe(deps, key);
    store.delete(key);
    forgetDraft(key);
    session = null;
    closeImage();
    location.replace(deps.backHash());
  } catch (error) {
    showSaveError(error instanceof BackendError ? error.message : `Poisto epäonnistui: ${String(error)}.`);
  } finally {
    current.saving = false;
    setBusy(false);
  }
}

function wire(deps: EditDeps, store: Store): void {
  if (wired) return;
  wired = true;
  const form = byId<HTMLFormElement>('edit-form');
  // VR-23: the categories of src/core/categories.json after "Ei kategoriaa".
  categorySelect().append(
    ...CATEGORIES.map(({ id, name }) => {
      const option = element('option', name);
      option.value = id;
      return option;
    }),
  );
  form.addEventListener('input', (event) => {
    if (event.target === byId('edit-image-input')) return; // the image part reports its own changes
    if (event.target === tagInput()) takeTypedTags(store, false);
    changed(store);
  });
  wireImagePicker({ drafts: deps.draftImages, images: deps.fullImages }, () => changed(store));
  wireIngredientRows(() => changed(store));
  // Only the save button saves: the keyboard's Go key in a field must not save a half-typed recipe.
  form.addEventListener('submit', (event) => event.preventDefault()); // never submitted anywhere (CSP form-action 'none')
  byId('edit-save').addEventListener('click', () => void save(deps, store));
  // The keyboard's Valmis (Enter) in the time field closes the keyboard, so the top bar shows again (VR-08).
  timeInput().addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229) return; // 229: the key that ends a composition
    event.preventDefault();
    timeInput().blur();
  });
  tagInput().addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault(); // Enter adds the tag instead of submitting the form
    takeTypedTags(store, true);
  });
  byId('edit-delete').addEventListener('click', () => void removeRecipe(deps, store));
  byId('edit-cancel').addEventListener('click', () => {
    if (!session) return;
    void leave(session.key === NEW_RECIPE ? deps.backHash() : hashes.recipe(session.key));
  });
  byId('edit-discard').addEventListener('click', () => {
    if (!session) return;
    forgetDraft(session.key);
    const key = session.key;
    session = null;
    const recipe = store.state().recipes.get(key);
    if (key !== NEW_RECIPE && !recipe) return void location.replace(deps.backHash()); // deleted meanwhile
    start(key, recipe ?? null, store);
  });
}

function start(key: string, recipe: Recipe | null, store: Store): void {
  const stored = recipe ? formFromRecipe(recipe) : emptyForm();
  // As the rows will give it back, so opening the form is not a change.
  const original = { ...stored, ingredients: textFromRows(rowsFromText(stored.ingredients)) };
  const draft = loadDraft(localStorage, key);
  session = {
    key,
    original,
    baseUpdatedAt: draft ? draft.baseUpdatedAt : (recipe?.updatedAt ?? null),
    tags: [...(draft?.form.tags ?? original.tags)],
    saving: false,
  };
  writeForm(draft?.form ?? original);
  startImage(key, recipe?.image ?? null, draft?.form.image ?? 'keep');
  byId('edit-title').textContent = key === NEW_RECIPE ? 'Uusi resepti' : 'Muokkaa';
  byId('edit-delete').hidden = key === NEW_RECIPE;
  byId('edit-notice').hidden = draft === null;
  byId('edit-notice-text').textContent = draft ? 'Jatkat tallentamatonta muokkausta tältä laitteelta.' : '';
  showErrors({});
  showSaveError(null);
  renderTags(store);
  window.scrollTo(0, 0);
}

/**
 * Opens the form for a new recipe (id null) or an existing one. Returns false
 * while the recipe is not loaded yet; the caller tries again after loading.
 */
export function openEditor(id: string | null, deps: EditDeps, store: Store): boolean {
  wire(deps, store);
  const key = id ?? NEW_RECIPE;
  if (session?.key === key) return true; // already open: keep what is typed
  if (id === null) {
    start(key, null, store);
    return true;
  }
  const recipe = store.state().recipes.get(id);
  if (recipe) {
    start(key, recipe, store);
    return true;
  }
  // Deleted by the other user meanwhile: an unsaved edit is still offered, and saving it adds the recipe again.
  if (store.state().status === 'ready' && loadDraft(localStorage, key) !== null) {
    start(key, null, store);
    return true;
  }
  return false;
}

/** Forget the open form when another view opens (its draft stays on the device). */
export function closeEditor(): void {
  session = null;
  closeImage();
}
