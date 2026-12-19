/**
 * The theme choice (VR-25): light by default, dark, or the phone's own mode.
 * The choice sets data-theme on <html> (base.css picks the colours) and is
 * kept on this device. The browser's theme colour follows the background.
 */
import { readTheme, saveTheme, type Theme } from '../state/preferences.ts';

/** Applies the theme; the background colour is read back from the page, so it is defined in base.css only. */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  const meta = document.getElementById('theme-color');
  if (meta) meta.setAttribute('content', getComputedStyle(document.body).backgroundColor);
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-theme-choice]')) {
    button.setAttribute('aria-pressed', String(button.dataset.themeChoice === theme));
  }
}

/** Applies the stored choice and connects the buttons of the settings view. Call as early as possible. */
export function setupTheme(): void {
  applyTheme(readTheme(localStorage));
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-theme-choice]')) {
    button.addEventListener('click', () => {
      const theme = button.dataset.themeChoice as Theme;
      saveTheme(localStorage, theme);
      applyTheme(theme);
    });
  }
  // "Järjestelmä" follows the phone; the theme colour must follow too.
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme(readTheme(localStorage)));
}
