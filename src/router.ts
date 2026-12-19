/**
 * Routes live in the # part of the address (A8), so GitHub Pages never sees
 * them and a reload never returns 404.
 */

export type Route =
  | { name: 'home' }
  | { name: 'list' }
  | { name: 'favorites' }
  | { name: 'login' }
  | { name: 'recipe'; id: string }
  | { name: 'edit'; id: string }
  | { name: 'new' }
  | { name: 'settings' };

export const hashes = {
  home: '#/',
  list: '#/reseptit',
  favorites: '#/suosikit',
  login: '#/kirjaudu',
  newRecipe: '#/uusi',
  settings: '#/asetukset',
  recipe: (id: string) => `#/resepti/${encodeURIComponent(id)}`,
  edit: (id: string) => `#/resepti/${encodeURIComponent(id)}/muokkaa`,
};

const ID = '([A-Za-z0-9-]+)';

/** Unknown addresses fall back to the home view (VR-20). */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/\/+$/, '');
  if (path === '/kirjaudu') return { name: 'login' };
  if (path === '/reseptit') return { name: 'list' };
  if (path === '/suosikit') return { name: 'favorites' };
  if (path === '/uusi') return { name: 'new' };
  if (path === '/asetukset') return { name: 'settings' };
  let match = new RegExp(`^/resepti/${ID}$`).exec(path);
  if (match) return { name: 'recipe', id: match[1]! };
  match = new RegExp(`^/resepti/${ID}/muokkaa$`).exec(path);
  if (match) return { name: 'edit', id: match[1]! };
  return { name: 'home' };
}
