import { describe, expect, it } from 'vitest';
import { createDraftImages } from './draft-images.ts';
import { cacheKey, createImageStore, createImageUrls, type CacheLike, type ImageStore } from './image-cache.ts';

function fakeCache(options: { failPuts?: boolean } = {}): CacheLike & { entries: Map<string, Blob> } {
  const entries = new Map<string, Blob>();
  return {
    entries,
    match: async (key) => (entries.has(key) ? new Response(entries.get(key)) : undefined),
    put: async (key, response) => {
      if (options.failPuts) throw new DOMException('full', 'QuotaExceededError');
      entries.set(key, await response.blob());
    },
    delete: async (key) => entries.delete(key),
    keys: async () => [...entries.keys()].map((url) => ({ url })),
  };
}

const text = (blob: Blob) => blob.text();

describe('image store (EV-05)', () => {
  it('downloads an image once and serves it from the device after that', async () => {
    const cache = fakeCache();
    const downloads: string[] = [];
    const store = createImageStore(async () => cache, async (path) => {
      downloads.push(path);
      return new Blob([`file ${path}`]);
    });
    expect(await text(await store.blob('r1/a_thumb.jpg'))).toBe('file r1/a_thumb.jpg');
    expect(await text(await store.blob('r1/a_thumb.jpg'))).toBe('file r1/a_thumb.jpg');
    expect(downloads).toEqual(['r1/a_thumb.jpg']);
    expect([...cache.entries.keys()]).toEqual([cacheKey('r1/a_thumb.jpg')]);
  });

  it('does not download a file the user just uploaded', async () => {
    const cache = fakeCache();
    const store = createImageStore(async () => cache, async () => {
      throw new Error('should not download');
    });
    await store.keep('r1/b.jpg', new Blob(['uploaded']));
    expect(await text(await store.blob('r1/b.jpg'))).toBe('uploaded');
  });

  it('still shows the image when the device has no cache or refuses to store it', async () => {
    const download = async () => new Blob(['net']);
    expect(await text(await createImageStore(async () => null, download).blob('p.jpg'))).toBe('net');
    expect(await text(await createImageStore(async () => fakeCache({ failPuts: true }), download).blob('p.jpg'))).toBe('net');
  });

  it('passes a download failure on and keeps nothing', async () => {
    const cache = fakeCache();
    const store = createImageStore(async () => cache, async () => {
      throw new Error('Palvelu ei vastaa.');
    });
    await expect(store.blob('p.jpg')).rejects.toThrow('Palvelu ei vastaa.');
    expect(cache.entries.size).toBe(0);
  });

  it('prunes files no recipe uses, and only those', async () => {
    const cache = fakeCache();
    const store = createImageStore(async () => cache, async () => new Blob());
    for (const path of ['r1/a.jpg', 'r1/a_thumb.jpg', 'r2/old.jpg']) await store.keep(path, new Blob([path]));
    cache.entries.set('https://example.com/other', new Blob());
    await store.prune(new Set(['r1/a.jpg', 'r1/a_thumb.jpg']));
    expect([...cache.entries.keys()].sort()).toEqual([cacheKey('r1/a.jpg'), cacheKey('r1/a_thumb.jpg'), 'https://example.com/other'].sort());
  });
});

describe('image URLs', () => {
  function fakeUrls() {
    let next = 0;
    const live = new Set<string>();
    return {
      live,
      create: () => {
        const url = `blob:${++next}`;
        live.add(url);
        return url;
      },
      revoke: (url: string) => void live.delete(url),
    };
  }

  function countingStore(fail = false): ImageStore & { calls: number } {
    const store = {
      calls: 0,
      blob: async () => {
        store.calls += 1;
        if (fail) throw new Error('no');
        return new Blob(['x']);
      },
      keep: async () => undefined,
      prune: async () => undefined,
    };
    return store;
  }

  it('shares one load between parallel calls and answers later ones from memory', async () => {
    const store = countingStore();
    const images = createImageUrls(store, 10, fakeUrls());
    const [a, b] = await Promise.all([images.load('p'), images.load('p')]);
    expect(a).toBe(b);
    expect(images.peek('p')).toBe(a);
    expect(await images.load('p')).toBe(a);
    expect(store.calls).toBe(1);
  });

  it('keeps at most the given number of URLs, releasing the least recently used', async () => {
    const urls = fakeUrls();
    const images = createImageUrls(countingStore(), 2, urls);
    const a = await images.load('a');
    await images.load('b');
    images.peek('a'); // a is now more recent than b
    await images.load('c');
    expect(images.peek('b')).toBeUndefined();
    expect(images.peek('a')).toBe(a);
    expect(urls.live.size).toBe(2);
  });

  it('does not remember a failure, so the next view tries again', async () => {
    const store = countingStore(true);
    const images = createImageUrls(store, 10, fakeUrls());
    await expect(images.load('p')).rejects.toThrow();
    await expect(images.load('p')).rejects.toThrow();
    expect(store.calls).toBe(2);
  });

  it('releases everything on sign-out, also a load still on its way', async () => {
    const urls = fakeUrls();
    const images = createImageUrls(countingStore(), 10, urls);
    await images.load('a');
    const late = images.load('b');
    images.clear();
    await expect(late).rejects.toThrow();
    expect(urls.live.size).toBe(0);
    expect(images.peek('a')).toBeUndefined();
  });
});

describe('draft images (VR-16)', () => {
  it('keeps the chosen image of a draft until it is removed', async () => {
    const cache = fakeCache();
    const drafts = createDraftImages(async () => cache);
    expect(await drafts.save('new', { full: new Blob(['full']), thumb: new Blob(['thumb']) })).toBe(true);
    const loaded = await drafts.load('new');
    expect(await text(loaded!.full)).toBe('full');
    expect(await text(loaded!.thumb)).toBe('thumb');
    expect(await drafts.load('r1')).toBeNull();
    await drafts.remove('new');
    expect(await drafts.load('new')).toBeNull();
    expect(cache.entries.size).toBe(0);
  });

  it('reports a refused write and leaves no half image behind', async () => {
    const cache = fakeCache({ failPuts: true });
    const drafts = createDraftImages(async () => cache);
    expect(await drafts.save('new', { full: new Blob(['f']), thumb: new Blob(['t']) })).toBe(false);
    expect(await drafts.load('new')).toBeNull();
    expect(await createDraftImages(async () => null).save('new', { full: new Blob(), thumb: new Blob() })).toBe(false);
  });
});
