/**
 * EV-02: the recipes are on the screen within 2 seconds of opening the app
 * (200 recipes). The app measures each cold start itself, up to the first
 * view with the recipes (Koti since V6), and shows the time in the settings
 * view (decisions 0007, 0009).
 */
export const LIST_LIMIT_MS = 2000;

const seconds = (ms: number): string => (ms / 1000).toFixed(2).replace('.', ',');

export function startupTimeText(ms: number | null, recipes: number): string {
  if (ms === null) {
    return 'Ei mitattu tällä avauskerralla. Mittaus tehdään, kun sovellus avataan suljetusta tilasta kirjautuneena.';
  }
  const verdict = ms < LIST_LIMIT_MS ? 'Alle rajan' : 'Yli rajan';
  return `${verdict} (${LIST_LIMIT_MS / 1000} s): reseptit näkyivät ${seconds(ms)} s:n kuluttua avaamisesta, ${recipes} reseptiä.`;
}

/**
 * EV-02 since V6 (decision 0009): the app opens on Koti, so the drawing of the
 * whole Reseptit tab is timed separately, from the tap to the drawn cards.
 */
export function listDrawText(ms: number | null, recipes: number): string {
  if (ms === null) return 'Reseptit-välilehteä ei ole vielä avattu tällä avauskerralla.';
  const verdict = ms < LIST_LIMIT_MS ? 'Alle rajan' : 'Yli rajan';
  return `${verdict} (${LIST_LIMIT_MS / 1000} s): Reseptit-välilehden piirto ${seconds(ms)} s, ${recipes} reseptiä.`;
}
