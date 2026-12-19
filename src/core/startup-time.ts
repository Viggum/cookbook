/**
 * EV-02: the list is on the screen within 2 seconds of opening the app (200
 * recipes). The app measures each cold start itself and shows the time in the
 * settings view (decision 0007).
 */
export const LIST_LIMIT_MS = 2000;

const seconds = (ms: number): string => (ms / 1000).toFixed(2).replace('.', ',');

export function startupTimeText(ms: number | null, recipes: number): string {
  if (ms === null) {
    return 'Ei mitattu tällä avauskerralla. Mittaus tehdään, kun sovellus avataan suljetusta tilasta kirjautuneena.';
  }
  const verdict = ms < LIST_LIMIT_MS ? 'Alle rajan' : 'Yli rajan';
  return `${verdict} (${LIST_LIMIT_MS / 1000} s): lista näkyi ${seconds(ms)} s:n kuluttua avaamisesta, ${recipes} reseptiä.`;
}
