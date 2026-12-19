import { expect, it } from 'vitest';
import { hashes, parseRoute } from './router.ts';

const ID = '0b7c5f1e-1111-2222-3333-444455556666';

it.each([
  ['', { name: 'home' }],
  ['#', { name: 'home' }],
  [hashes.home, { name: 'home' }],
  [hashes.list, { name: 'list' }],
  [`${hashes.list}/`, { name: 'list' }],
  [hashes.favorites, { name: 'favorites' }],
  ['#/suosikit', { name: 'favorites' }],
  [hashes.login, { name: 'login' }],
  [`${hashes.login}/`, { name: 'login' }],
  [hashes.newRecipe, { name: 'new' }],
  [hashes.settings, { name: 'settings' }],
  [hashes.recipe(ID), { name: 'recipe', id: ID }],
  [hashes.edit(ID), { name: 'edit', id: ID }],
  ['#/resepti/', { name: 'home' }],
  ['#/resepti/a%2Fb', { name: 'home' }],
  ['#/resepti/<script>', { name: 'home' }],
  ['#/tuntematon', { name: 'home' }],
])('parses %j', (hash, route) => {
  expect(parseRoute(hash)).toEqual(route);
});
