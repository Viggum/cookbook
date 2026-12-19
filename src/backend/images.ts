/**
 * Image files in the private bucket recipe-images (B3, TS-03). Files are only
 * read signed in (download with the session), never through public or signed
 * links, and never replaced: a changed image gets new names.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { imageFilesFor, type ImageFiles } from '../core/images.ts';
import { BackendError } from './recipes.ts';
import type { BackendErrorLike } from './errors.ts';

export const IMAGE_BUCKET = 'recipe-images';

/** The two JPEG files made on the phone (EV-04). */
export interface CompressedImage {
  full: Blob;
  thumb: Blob;
}

export interface ImageApi {
  /** Uploads both files under new names; if the second fails, the first is removed again. */
  upload(recipeId: string, image: CompressedImage): Promise<ImageFiles>;
  download(path: string): Promise<Blob>;
  /** Removes the files; a failure only leaves unused files behind, so it is reported, not thrown. */
  remove(files: readonly ImageFiles[]): Promise<boolean>;
}

/**
 * A Storage error in the form backendErrorMessage reads (VR-19). Storage
 * gives the HTTP status, and the rule refusal and size limit also as a
 * statusCode text; a missing status means no response.
 */
export function storageErrorLike(error: { status?: number; statusCode?: string; message?: string }): BackendErrorLike & { message?: string } {
  const code = error.statusCode ?? String(error.status ?? '');
  const message = error.message ?? '';
  // Storage answers an expired or invalid token with 400/403 and a JWT message.
  if (/jwt|exp claim/i.test(message)) return { status: 401 };
  if (code === '403' || /row-level security/i.test(message)) return { code: '42501', status: 403 };
  if (code === '413') return { code: 'image_too_large', status: 413 };
  return { status: error.status ?? 0, code: error.statusCode };
}

export function createImageApi(client: SupabaseClient, newId: () => string = () => crypto.randomUUID()): ImageApi {
  const bucket = () => client.storage.from(IMAGE_BUCKET);
  const put = async (path: string, file: Blob): Promise<void> => {
    const { error } = await bucket().upload(path, file, { contentType: 'image/jpeg', upsert: false });
    if (error) throw new BackendError(storageErrorLike(error));
  };
  const api: ImageApi = {
    async upload(recipeId, image) {
      const files = imageFilesFor(recipeId, newId());
      await put(files.imagePath, image.full);
      try {
        await put(files.thumbPath, image.thumb);
      } catch (error) {
        await api.remove([files]);
        throw error;
      }
      return files;
    },
    async download(path) {
      const { data, error } = await bucket().download(path);
      if (error) throw new BackendError(storageErrorLike(error));
      return data;
    },
    async remove(files) {
      const paths = files.flatMap((f) => [f.imagePath, f.thumbPath]);
      if (paths.length === 0) return true;
      try {
        const { error } = await bucket().remove(paths);
        return error === null;
      } catch {
        return false;
      }
    },
  };
  return api;
}
