import { expect, it } from 'vitest';
import { HOME_HASH, LOGIN_HASH, parseRoute } from './router.ts';

it.each([
  ['', 'home'],
  ['#', 'home'],
  [HOME_HASH, 'home'],
  [LOGIN_HASH, 'login'],
  [`${LOGIN_HASH}/`, 'login'],
  ['#/tuntematon', 'home'],
])('parses %j as %s', (hash, name) => {
  expect(parseRoute(hash).name).toBe(name);
});
