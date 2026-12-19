/**
 * Notices above the recipes on Koti and Reseptit: unsaved edits (VR-16) and a
 * failed load, which is shown as an error, never as an empty list (VR-19).
 */
import type { Draft } from '../state/drafts.ts';
import { NEW_RECIPE } from '../state/drafts.ts';
import type { StoreState } from '../state/store.ts';
import { hashes } from '../router.ts';
import { element } from './dom.ts';

function notice(text: string, buttonText: string, onClick: () => void, alert = false): HTMLElement {
  const card = element('div', '', `card notice stack${alert ? ' alert' : ''}`);
  const button = element('button', buttonText, 'secondary');
  button.type = 'button';
  button.addEventListener('click', onClick);
  card.append(element('p', text), button);
  return card;
}

export function renderNotices(box: HTMLElement, state: StoreState, drafts: readonly Draft[], refresh: () => void): void {
  box.replaceChildren();
  for (const draft of drafts) {
    const name = draft.form.title.trim() || 'nimetön resepti';
    const hash = draft.recipeId === NEW_RECIPE ? hashes.newRecipe : hashes.edit(draft.recipeId);
    box.append(notice(`Tallentamaton ${draft.recipeId === NEW_RECIPE ? 'uusi resepti' : 'muokkaus'}: ${name}`, 'Jatka', () => location.assign(hash)));
  }
  if (state.error !== null) {
    const message = state.status === 'ready' ? `${state.error} Lista voi olla vanhentunut.` : state.error;
    box.append(notice(message, 'Yritä uudelleen', refresh, true));
  }
}
