import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { backendErrorMessage, MESSAGES } from './errors.ts';
import { createImageApi, IMAGE_BUCKET, isAlreadyStored, storageErrorLike } from './images.ts';

describe('storage errors (VR-19)', () => {
  it.each([
    ['no response', { message: 'Failed to fetch' }, MESSAGES.unreachable],
    ['server error', { status: 503, statusCode: '503', message: 'Service Unavailable' }, MESSAGES.unreachable],
    ['rule refusal (status text)', { status: 400, statusCode: '403', message: 'new row violates row-level security policy' }, MESSAGES.forbidden],
    ['rule refusal (HTTP 403)', { status: 403, message: 'Unauthorized' }, MESSAGES.forbidden],
    ['expired token', { status: 400, statusCode: '403', message: 'exp claim timestamp check failed' }, MESSAGES.sessionExpired],
    ['file over the bucket limit', { status: 413, statusCode: '413', message: 'Payload too large' }, MESSAGES.imageTooLarge],
  ])('%s', (_label, error, expected) => {
    expect(backendErrorMessage(storageErrorLike(error))).toBe(expected);
  });

  it('names the code of an unexpected error', () => {
    expect(backendErrorMessage(storageErrorLike({ status: 400, statusCode: '409', message: 'Duplicate' }))).toBe(
      'Toiminto epäonnistui (409, 400). Yritä uudelleen.',
    );
  });
});

/** A bucket in memory behind the supabase-js storage calls used by createImageApi. */
function fakeStorage(options: { failUploadOf?: string; removeThrows?: boolean } = {}) {
  const files = new Set<string>();
  const buckets: string[] = [];
  const client = {
    storage: {
      from: (bucket: string) => {
        buckets.push(bucket);
        return {
          upload: async (path: string, _file: Blob, opts: { contentType?: string; upsert?: boolean }) => {
            if (path === options.failUploadOf) return { data: null, error: { status: 503, statusCode: '503', message: 'down' } };
            if (opts.contentType !== 'image/jpeg' || opts.upsert !== false) throw new Error('unexpected upload options');
            if (files.has(path)) return { data: null, error: { status: 409, statusCode: '409', message: 'Duplicate' } };
            files.add(path);
            return { data: { path }, error: null };
          },
          remove: async (paths: string[]) => {
            if (options.removeThrows) throw new TypeError('Failed to fetch');
            for (const path of paths) files.delete(path);
            return { data: [], error: null };
          },
        };
      },
    },
  } as unknown as SupabaseClient;
  return { client, files, buckets };
}

const image = { full: new Blob(['full']), thumb: new Blob(['thumb']) };

describe('createImageApi (EV-01, B3)', () => {
  it('uploads both files under new names in the recipe folder of the private bucket, never replacing', async () => {
    const { client, files, buckets } = fakeStorage();
    const files1 = await createImageApi(client, () => 'u1').upload('r1', image);
    expect(files1).toEqual({ imagePath: 'r1/u1.jpg', thumbPath: 'r1/u1_thumb.jpg' });
    expect([...files].sort()).toEqual(['r1/u1.jpg', 'r1/u1_thumb.jpg']);
    expect(new Set(buckets)).toEqual(new Set([IMAGE_BUCKET]));
  });

  it('removes the uploaded image again when the thumbnail fails, and reports the failure', async () => {
    const { client, files } = fakeStorage({ failUploadOf: 'r1/u1_thumb.jpg' });
    await expect(createImageApi(client, () => 'u1').upload('r1', image)).rejects.toThrow(MESSAGES.unreachable);
    expect(files.size).toBe(0);
  });

  it('reports a failed removal instead of throwing (it only leaves unused files)', async () => {
    const { client } = fakeStorage({ removeThrows: true });
    expect(await createImageApi(client).remove([{ imagePath: 'r1/a.jpg', thumbPath: 'r1/a_thumb.jpg' }])).toBe(false);
  });

  it('uploads a backup\'s files under their own names, and a file already there is fine (VR-18)', async () => {
    const { client, files } = fakeStorage();
    const api = createImageApi(client);
    files.add('r1/u1.jpg');
    await api.uploadAt({ imagePath: 'r1/u1.jpg', thumbPath: 'r1/u1_thumb.jpg' }, image);
    expect([...files].sort()).toEqual(['r1/u1.jpg', 'r1/u1_thumb.jpg']);
  });

  it('removes both files of a backup again when the second upload fails', async () => {
    const { client, files } = fakeStorage({ failUploadOf: 'r1/u1_thumb.jpg' });
    await expect(createImageApi(client).uploadAt({ imagePath: 'r1/u1.jpg', thumbPath: 'r1/u1_thumb.jpg' }, image)).rejects.toThrow(MESSAGES.unreachable);
    expect(files.size).toBe(0);
  });

  it('a new image never accepts an existing name', async () => {
    const { client, files } = fakeStorage();
    files.add('r1/u1.jpg');
    await expect(createImageApi(client, () => 'u1').upload('r1', image)).rejects.toThrow(/409/);
  });

  it.each([
    [{ status: 409, message: 'Duplicate' }, true],
    [{ status: 400, statusCode: '409', message: 'The resource already exists' }, true],
    [{ status: 400, statusCode: '403', message: 'new row violates row-level security policy' }, false],
    [{ message: 'Failed to fetch' }, false],
  ])('recognises an existing file: %o', (error, expected) => {
    expect(isAlreadyStored(error)).toBe(expected);
  });
});
