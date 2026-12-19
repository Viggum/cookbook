/**
 * Images on the device (EV-05): a downloaded image is kept in the Cache API
 * under the cache "cookbook-images", so each file crosses the network once.
 * File names never change (B3), so a cached copy is never out of date. The
 * views show images as object URLs (blob:), because the files are private and
 * are fetched with the session, never through a public link (TS-03).
 */
import { APP_ID } from '../app-id.ts';

/** The part of the Cache API used here; a fake implements it in the tests. */
export interface CacheLike {
  match(key: string): Promise<Response | undefined>;
  put(key: string, response: Response): Promise<void>;
  delete(key: string): Promise<boolean>;
  keys(): Promise<readonly { url: string }[]>;
}

/** null when the device offers no cache (then images are only downloaded). */
export type OpenCache = () => Promise<CacheLike | null>;

export const IMAGE_CACHE = `${APP_ID}-images`;

/** Cache keys are URLs; this origin is reserved (.invalid) and never fetched. */
const KEY_ORIGIN = 'https://cookbook.invalid/';

export function cacheKey(name: string): string {
  return KEY_ORIGIN + name.split('/').map(encodeURIComponent).join('/');
}

function nameOfKey(url: string): string | null {
  if (!url.startsWith(KEY_ORIGIN)) return null;
  try {
    return url.slice(KEY_ORIGIN.length).split('/').map(decodeURIComponent).join('/');
  } catch {
    return null;
  }
}

/** Opens a named cache of this app; a device without one (or a refusal) gives null. */
export function openNamedCache(name: string): OpenCache {
  return async () => {
    try {
      return 'caches' in globalThis ? await caches.open(name) : null;
    } catch {
      return null;
    }
  };
}

export interface ImageStore {
  /** The file from the device if it is there, otherwise downloaded and kept. */
  blob(path: string): Promise<Blob>;
  /** Keeps a file the user just uploaded, so it is not downloaded back. */
  keep(path: string, blob: Blob): Promise<void>;
  /** Removes kept files that no recipe uses any more (replaced, removed or deleted). */
  prune(used: ReadonlySet<string>): Promise<void>;
}

export function createImageStore(open: OpenCache, download: (path: string) => Promise<Blob>): ImageStore {
  // A failed cache write never breaks showing the image.
  const keep = async (path: string, blob: Blob): Promise<void> => {
    try {
      await (await open())?.put(cacheKey(path), new Response(blob, { headers: { 'Content-Type': 'image/jpeg' } }));
    } catch {
      // ignore: the image is still shown, and downloaded again next time
    }
  };
  return {
    async blob(path) {
      const cache = await open();
      const cached = await cache?.match(cacheKey(path)).catch(() => undefined);
      if (cached) return cached.blob();
      const blob = await download(path);
      await keep(path, blob);
      return blob;
    },
    keep,
    async prune(used) {
      const cache = await open();
      if (!cache) return;
      try {
        for (const request of await cache.keys()) {
          const path = nameOfKey(request.url);
          if (path !== null && !used.has(path)) await cache.delete(request.url);
        }
      } catch {
        // ignore: pruning is tried again after the next refresh
      }
    },
  };
}

/** Object URLs of images for the views. */
export interface ImageUrls {
  /** The URL if the image is already in memory (draws without flicker). */
  peek(path: string): string | undefined;
  /** Loads the image; parallel calls share one load, and a failure is not remembered. */
  load(path: string): Promise<string>;
  /** Releases every URL (sign-out). */
  clear(): void;
}

interface UrlFactory {
  create(blob: Blob): string;
  revoke(url: string): void;
}

const browserUrls: UrlFactory = { create: (blob) => URL.createObjectURL(blob), revoke: (url) => URL.revokeObjectURL(url) };

/**
 * Keeps at most `limit` URLs in memory (least recently used released first):
 * all thumbnails of the list, but only a few full-size images.
 */
export function createImageUrls(store: ImageStore, limit: number, urls: UrlFactory = browserUrls): ImageUrls {
  const ready = new Map<string, string>();
  const loading = new Map<string, Promise<string>>();
  let generation = 0;

  const touch = (path: string, url: string): void => {
    ready.delete(path);
    ready.set(path, url);
    while (ready.size > limit) {
      const [oldest, oldUrl] = ready.entries().next().value as [string, string];
      ready.delete(oldest);
      urls.revoke(oldUrl);
    }
  };

  return {
    peek(path) {
      const url = ready.get(path);
      if (url !== undefined) touch(path, url);
      return url;
    },
    load(path) {
      const url = ready.get(path);
      if (url !== undefined) {
        touch(path, url);
        return Promise.resolve(url);
      }
      let pending = loading.get(path);
      if (!pending) {
        const started = generation;
        pending = store
          .blob(path)
          .then((blob) => {
            if (started !== generation) throw new Error('Image cache was cleared');
            const created = urls.create(blob);
            touch(path, created);
            return created;
          })
          .finally(() => {
            if (started === generation) loading.delete(path);
          });
        loading.set(path, pending);
      }
      return pending;
    },
    clear() {
      generation += 1;
      for (const url of ready.values()) urls.revoke(url);
      ready.clear();
      loading.clear();
    },
  };
}
