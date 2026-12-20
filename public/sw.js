// Service worker of the Reseptikirja app (copied from Viggum/pwa-apps). Scope: /cookbook/.
//
// Caches only the app's page and the build's hashed JS/CSS (allowlist). Never
// caches Supabase requests (other origin), recipe images or other user data:
// the page itself keeps images in the caches cookbook-images and
// cookbook-draft-images (EV-05, VR-16), which this worker never deletes.
// Release a new version: bump VERSION and src/app-version.ts (a test keeps them equal).
'use strict';

const APP_ID = 'cookbook';
const VERSION = '0.10.0';

const SHELL_PREFIX = `${APP_ID}-shell-`;
const SHELL_CACHE = `${SHELL_PREFIX}${VERSION}`;
const SCOPE_PATH = new URL(self.registration.scope).pathname; // /cookbook/
const ASSETS_PATH = new URL('assets/', self.registration.scope).pathname; // /cookbook/assets/
const CACHEABLE_ASSET = /\.(?:js|css)$/;

function isCacheable(request, url) {
  if (request.method !== 'GET' || url.origin !== self.location.origin) return false;
  if (request.mode === 'navigate') {
    return url.pathname === SCOPE_PATH || url.pathname === `${SCOPE_PATH}index.html`;
  }
  return url.pathname.startsWith(ASSETS_PATH) && CACHEABLE_ASSET.test(url.pathname);
}

function isStorable(response) {
  return response.ok && response.type === 'basic' && !response.redirected;
}

// A failed cache write (e.g. storage full) must never break loading the app.
async function store(cache, request, response) {
  try {
    await cache.put(request, response);
  } catch {
    // ignore: the network response is still served
  }
}

// Page: network first, so a new deployment is picked up whenever online.
async function networkFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request);
    if (isStorable(response)) await store(cache, request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    throw error;
  }
}

// Hashed build files never change, so the cached copy is always valid.
async function cacheFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (isStorable(response)) await store(cache, request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (!isCacheable(event.request, url)) return; // browser default, nothing stored
  event.respondWith(event.request.mode === 'navigate' ? networkFirst(event.request) : cacheFirst(event.request));
});

// Delete only this app's older shell caches; other apps' caches on the same
// origin and this app's other caches are never touched (A8).
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith(SHELL_PREFIX) && name !== SHELL_CACHE)
            .map((name) => caches.delete(name)),
        ),
      ),
  );
});

// A new version waits until the user chooses to take it into use.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
  if (event.data?.type === 'GET_VERSION') {
    event.source?.postMessage({ type: 'VERSION', appId: APP_ID, version: VERSION });
  }
});
