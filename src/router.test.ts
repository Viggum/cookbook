import { expect, it } from 'vitest';
import { hashes, parseRoute } from './router.ts';

const ID = '0b7c5f1e-1111-2222-3333-444455556666';

it.each([
  ['', { name: 'list' }],
  ['#', { name: 'list' }],
  [hashes.list, { name: 'list' }],
  [hashes.login, { name: 'login' }],
  [`${hashes.login}/`, { name: 'login' }],
  [hashes.newRecipe, { name: 'new' }],
  [hashes.settings, { name: 'settings' }],
  [hashes.recipe(ID), { name: 'recipe', id: ID }],
  [hashes.edit(ID), { name: 'edit', id: ID }],
  ['#/resepti/', { name: 'list' }],
  ['#/resepti/a%2Fb', { name: 'list' }],
  ['#/resepti/<script>', { name: 'list' }],
  ['#/tuntematon', { name: 'list' }],
])('parses %j', (hash, route) => {
  expect(parseRoute(hash)).toEqual(route);
});
