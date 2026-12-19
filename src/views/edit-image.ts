/**
 * The image part of the edit form (VR-12, VR-13): choose a photo from the
 * camera or the photo library (one file input; iOS offers both), see it
 * compressed, or remove the image. Nothing is uploaded here: saving uploads
 * it (EV-01). A newly chosen image is kept with the draft (VR-16).
 *
 * V7: the image area is at the top of the form. Without an image the picker
 * is a large "Lisää kuva" area; with one, the picture shows cropped as in the
 * recipe view and the same picker is the "Vaihda kuva" button under it.
 */
import type { ImageChange } from '../backend/recipes.ts';
import { formatKilobytes, type ImageFiles } from '../core/images.ts';
import type { ImageChoice } from '../core/recipe.ts';
import type { DraftImages } from '../state/draft-images.ts';
import type { ImageUrls } from '../state/image-cache.ts';
import { compressImage, ImageError, type PreparedImage } from './compress-image.ts';
import { byId } from './dom.ts';

export interface ImageDeps {
  drafts: DraftImages;
  /** Full-size images for the preview of the stored image. */
  images: ImageUrls;
}

interface ImageState {
  /** Draft key: recipe id or NEW_RECIPE. */
  key: string;
  /** The recipe's stored image when the form opened. */
  stored: ImageFiles | null;
  choice: ImageChoice;
  pending: PreparedImage | null;
  pendingUrl: string | null;
  /** Compressing a photo or restoring the draft's image. */
  working: boolean;
  note: string;
}

let state: ImageState | null = null;
let deps: ImageDeps | null = null;
let onChange: () => void = () => undefined;

const input = () => byId<HTMLInputElement>('edit-image-input');

function setPending(current: ImageState, image: PreparedImage | null): void {
  if (current.pendingUrl) URL.revokeObjectURL(current.pendingUrl);
  current.pending = image;
  current.pendingUrl = image ? URL.createObjectURL(image.full) : null;
}

function sizeText(image: PreparedImage): string {
  const pixels = (size: PreparedImage['size']) => (size ? `${size.width} × ${size.height} px, ` : '');
  return `Uusi kuva: ${pixels(image.size)}${formatKilobytes(image.full.size)} · pikkukuva ${pixels(image.thumbSize)}${formatKilobytes(image.thumb.size)}. Kuva tallentuu, kun tallennat reseptin.`;
}

function render(): void {
  const current = state;
  if (!current) return;
  const preview = byId<HTMLImageElement>('edit-image-preview');
  const status = byId('edit-image-status');
  const pick = byId('edit-image-pick');
  const pickText = byId('edit-image-pick-text');
  const remove = byId<HTMLButtonElement>('edit-image-remove');

  const showsNew = current.choice === 'new' && current.pending !== null;
  const showsStored = current.choice === 'keep' && current.stored !== null;
  pickText.textContent = showsNew || showsStored ? 'Vaihda kuva' : 'Lisää kuva';
  pick.className = showsNew || showsStored ? 'button secondary' : 'image-drop';
  remove.hidden = !(showsNew || showsStored);
  byId<HTMLButtonElement>('edit-save').disabled = current.working;

  preview.hidden = !(showsNew || showsStored);
  if (showsNew) {
    preview.src = current.pendingUrl!;
  } else if (showsStored) {
    const path = current.stored!.imagePath;
    const ready = deps?.images.peek(path);
    if (ready) preview.src = ready;
    else {
      preview.removeAttribute('src');
      deps?.images
        .load(path)
        .then((url) => {
          if (state === current && current.choice === 'keep') preview.src = url;
        })
        .catch(() => {
          if (state === current) status.textContent = 'Nykyistä kuvaa ei voitu ladata. Se säilyy, ellet vaihda tai poista sitä.';
        });
    }
  } else {
    preview.removeAttribute('src');
  }

  if (current.working) status.textContent = 'Käsitellään kuvaa…';
  else if (current.note) status.textContent = current.note;
  else if (showsNew) status.textContent = sizeText(current.pending!);
  else if (current.choice === 'remove') status.textContent = 'Kuva poistetaan, kun tallennat reseptin.';
  else status.textContent = ''; // no image: the "Lisää kuva" area says it
}

async function choose(file: File): Promise<void> {
  const current = state;
  if (!current || current.working) return;
  current.working = true;
  current.note = '';
  render();
  try {
    const image = await compressImage(file);
    if (state !== current) return;
    setPending(current, image);
    current.choice = 'new';
    const kept = await deps!.drafts.save(current.key, image);
    if (state !== current) return;
    if (!kept) current.note = `${sizeText(image)} Kuvaa ei voitu tallentaa luonnokseen tälle laitteelle.`;
  } catch (error) {
    if (state !== current) return;
    current.note = error instanceof ImageError ? error.message : 'Kuvaa ei voitu käsitellä. Kokeile toista kuvaa.';
  } finally {
    if (state === current) {
      current.working = false;
      render();
      onChange();
    }
  }
}

function removeImage(): void {
  const current = state;
  if (!current || current.working) return;
  // Removing what is shown leaves no image: a stored one is removed when saving.
  current.choice = current.stored !== null ? 'remove' : 'keep';
  current.note = '';
  setPending(current, null);
  void deps!.drafts.remove(current.key);
  render();
  onChange();
}

/** Once: the file input and the remove button. `changed` runs after every change of the choice. */
export function wireImagePicker(imageDeps: ImageDeps, changed: () => void): void {
  deps = imageDeps;
  onChange = changed;
  input().addEventListener('change', () => {
    const file = input().files?.[0];
    input().value = ''; // the same photo can be chosen again
    if (file) void choose(file);
  });
  byId('edit-image-remove').addEventListener('click', removeImage);
}

/**
 * Starts the image part for a form. A draft that had a new image gets it back
 * from the device; if it is gone, the form keeps the stored image instead.
 */
export function startImage(key: string, stored: ImageFiles | null, choice: ImageChoice): void {
  closeImage();
  const current: ImageState = { key, stored, choice, pending: null, pendingUrl: null, working: choice === 'new', note: '' };
  state = current;
  render();
  if (choice !== 'new') return;
  void deps!.drafts.load(key).then((image) => {
    if (state !== current) return;
    current.working = false;
    if (image) setPending(current, image);
    else {
      current.choice = 'keep';
      current.note = 'Valitsemasi uusi kuva ei säilynyt tällä laitteella. Valitse se uudelleen.';
    }
    render();
    onChange();
  });
}

export function imageChoice(): ImageChoice {
  return state?.choice ?? 'keep';
}

/** What saving does to the image; null while a photo is still being prepared. */
export function imageChange(): ImageChange | null {
  if (!state || state.working) return null;
  if (state.choice === 'new' && state.pending) return { kind: 'new', image: state.pending };
  if (state.choice === 'remove') return { kind: 'remove' };
  return { kind: 'keep' };
}

/** Removes the draft's image from the device (with the text draft). */
export function forgetDraftImage(key: string): void {
  void deps?.drafts.remove(key);
}

/** Releases the preview when the form closes (the draft's image stays on the device). */
export function closeImage(): void {
  if (state) setPending(state, null);
  state = null;
}
