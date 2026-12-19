/**
 * A short message above the tab bar that goes away by itself (V9): used when a
 * favourite could not be stored, which can happen on any view (VR-19).
 */
import { byId } from './dom.ts';

/** Long enough to read two lines. */
const SHOW_MS = 6000;
let timer: ReturnType<typeof setTimeout> | undefined;

export function showToast(text: string): void {
  const toast = byId('toast');
  toast.textContent = text;
  toast.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(hideToast, SHOW_MS);
}

export function hideToast(): void {
  clearTimeout(timer);
  const toast = byId('toast');
  toast.hidden = true;
  toast.textContent = '';
}
