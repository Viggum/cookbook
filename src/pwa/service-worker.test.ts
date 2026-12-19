import { expect, it } from 'vitest';
import source from '../../public/sw.js?raw';

/**
 * Runs public/sw.js against fake browser APIs and checks what may be cached
 * and which caches an activation may delete (adapted from Viggum/pwa-apps).
 */
const ORIGIN = 'https://example.github.io';
const SCOPE = `${ORIGIN}/cookbook/`;

interface FakeRequest {
  url: string;
  method: string;
  mode: string;
}

interface FakeResponse {
  ok: boolean;
  type: string;
  redirected: boolean;
  clone(): FakeResponse;
}

type Listener = (event: Record<string, unknown>) => void;

function response(overrides: Partial<FakeResponse> = {}): FakeResponse {
  const result: FakeResponse = { ok: true, type: 'basic', redirected: false, clone: () => result, ...overrides };
  return result;
}

function loadServiceWorker(existingCaches: string[] = [], networkResponse: FakeResponse = response(), putFails = false) {
  const listeners = new Map<string, Listener>();
  const stores = new Map<string, Map<string, FakeResponse>>(existingCaches.map((name) => [name, new Map()]));
  const fakeCaches = {
    open: async (name: string) => {
      const store = stores.get(name) ?? new Map<string, FakeResponse>();
      stores.set(name, store);
      return {
        match: async (request: FakeRequest) => store.get(request.url),
        put: async (request: FakeRequest, stored: FakeResponse) => {
          if (putFails) throw new DOMException('Quota exceeded', 'QuotaExceededError');
          store.set(request.url, stored);
        },
      };
    },
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  };
  const fakeSelf = {
    registration: { scope: SCOPE },
    location: new URL(`${SCOPE}sw.js`),
    addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
    skipWaiting: () => undefined,
  };
  const fakeFetch = async () => networkResponse;
  new Function('self', 'caches', 'fetch', source)(fakeSelf, fakeCaches, fakeFetch);

  return {
    stores,
    /** The response the service worker gave for the last handled fetch. */
    lastResponse: undefined as unknown,
    /** Dispatches a fetch event; resolves to true if the service worker handled it. */
    async fetch(url: string, init: Partial<FakeRequest> = {}): Promise<boolean> {
      let handled: Promise<unknown> | undefined;
      const request: FakeRequest = { url, method: 'GET', mode: 'no-cors', ...init };
      listeners.get('fetch')!({ request, respondWith: (p: Promise<unknown>) => (handled = p) });
      if (handled) this.lastResponse = await handled;
      return handled !== undefined;
    },
    async activate(): Promise<void> {
      let done: Promise<unknown> | undefined;
      listeners.get('activate')!({ waitUntil: (p: Promise<unknown>) => (done = p) });
      await done;
    },
    cachedUrls(): string[] {
      return [...stores.values()].flatMap((store) => [...store.keys()]);
    },
  };
}

it("caches only the app's page and hashed JS/CSS, in caches named cookbook-shell-*", async () => {
  const sw = loadServiceWorker();
  const script = `${SCOPE}assets/index-AbC123.js`;
  const style = `${SCOPE}assets/index-AbC123.css`;

  expect(await sw.fetch(SCOPE, { mode: 'navigate' })).toBe(true);
  expect(await sw.fetch(`${SCOPE}index.html`, { mode: 'navigate' })).toBe(true);
  expect(await sw.fetch(script)).toBe(true);
  expect(await sw.fetch(style)).toBe(true);
  expect(sw.cachedUrls().sort()).toEqual([SCOPE, `${SCOPE}index.html`, style, script].sort());
  expect([...sw.stores.keys()].every((name) => name.startsWith('cookbook-shell-'))).toBe(true);
});

it.each([
  ['Supabase REST request', 'https://abcdefghijklmnopqrst.supabase.co/rest/v1/recipes?select=*', {}],
  ['Supabase auth request', 'https://abcdefghijklmnopqrst.supabase.co/auth/v1/token?grant_type=password', { method: 'POST' }],
  ['Supabase image', 'https://abcdefghijklmnopqrst.supabase.co/storage/v1/object/recipe-images/a/b.jpg', {}],
  ['image in assets', `${SCOPE}assets/photo-AbC123.jpg`, {}],
  ['icon', `${SCOPE}icons/icon-192.png`, {}],
  ['manifest', `${SCOPE}manifest.webmanifest`, {}],
  ['blob URL', `blob:${ORIGIN}/0b7c5f1e-1111-2222-3333-444455556666`, {}],
  ['data URL', 'data:image/jpeg;base64,AAAA', {}],
  ['another app on the same origin', `${ORIGIN}/pwa-apps/`, { mode: 'navigate' }],
  ['another app with a similar name', `${ORIGIN}/cookbook-old/`, { mode: 'navigate' }],
  ['another origin', 'https://cdn.example.com/cookbook/assets/lib.js', {}],
  ['a POST request', `${SCOPE}assets/index-AbC123.js`, { method: 'POST' }],
])('does not handle or cache: %s', async (_label, url, init) => {
  const sw = loadServiceWorker();
  expect(await sw.fetch(url, init)).toBe(false);
  expect(sw.cachedUrls()).toEqual([]);
});

it.each([
  ['an error response', response({ ok: false })],
  ['a redirected response', response({ redirected: true })],
  ['an opaque response', response({ type: 'opaque' })],
])('passes through but does not store %s', async (_label, networkResponse) => {
  const sw = loadServiceWorker([], networkResponse);
  expect(await sw.fetch(SCOPE, { mode: 'navigate' })).toBe(true);
  expect(await sw.fetch(`${SCOPE}assets/index-AbC123.js`)).toBe(true);
  expect(sw.cachedUrls()).toEqual([]);
});

it('serves the response even when storing it fails', async () => {
  const network = response();
  const sw = loadServiceWorker([], network, true);
  expect(await sw.fetch(SCOPE, { mode: 'navigate' })).toBe(true);
  expect(sw.lastResponse).toBe(network);
  expect(await sw.fetch(`${SCOPE}assets/index-AbC123.js`)).toBe(true);
  expect(sw.lastResponse).toBe(network);
});

it('deletes only its own older shell caches on activation', async () => {
  const others = ['counter-shell-0.1.1', 'receipt-calculator-shell-0.9.0', 'cookbook-images', 'cookbook-draft-images', 'cookbookx-shell-0.0.1'];
  const sw = loadServiceWorker(['cookbook-shell-0.0.0-old', ...others]);
  await sw.fetch(SCOPE, { mode: 'navigate' }); // creates the current shell cache
  const current = [...sw.stores.keys()].find((name) => !name.endsWith('-old') && !others.includes(name));

  await sw.activate();

  expect([...sw.stores.keys()].sort()).toEqual([current, ...others].sort());
});
