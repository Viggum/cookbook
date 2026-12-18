/**
 * Routes live in the # part of the address (A8), so GitHub Pages never sees
 * them and a reload never returns 404. Later phases add the recipe routes.
 */

export type Route = { name: 'home' } | { name: 'login' };

export const LOGIN_HASH = '#/kirjaudu';
export const HOME_HASH = '#/';

/** Unknown addresses fall back to the home view. */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/\/+$/, '');
  if (path === '/kirjaudu') return { name: 'login' };
  return { name: 'home' };
}
