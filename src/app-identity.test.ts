import { expect, it } from 'vitest';
import swSource from '../public/sw.js?raw';
import { APP_ID } from './app-id.ts';
import { APP_VERSION } from './app-version.ts';
import { AUTH_STORAGE_KEY } from './backend/client.ts';
import { DRAFT_IMAGE_CACHE } from './state/draft-images.ts';
import { IMAGE_CACHE } from './state/image-cache.ts';

it('uses the app id "cookbook" (A8)', () => {
  expect(APP_ID).toBe('cookbook');
});

it('keeps the app id and version in step with the service worker', () => {
  expect(swSource).toContain(`const APP_ID = '${APP_ID}';`);
  expect(swSource).toContain(`const VERSION = '${APP_VERSION}';`);
});

it('stores the Supabase session under a key that starts with the app id (TS-07)', () => {
  expect(AUTH_STORAGE_KEY.startsWith(`${APP_ID}:`)).toBe(true);
});

it('names the image caches with the app id, outside the shell caches a release deletes (TS-07, EV-05)', () => {
  for (const name of [IMAGE_CACHE, DRAFT_IMAGE_CACHE]) {
    expect(name.startsWith(`${APP_ID}-`)).toBe(true);
    expect(name.startsWith(`${APP_ID}-shell-`)).toBe(false);
  }
});
