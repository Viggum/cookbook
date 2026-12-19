/**
 * The newly chosen image of an unsaved form (VR-16): kept on the device in
 * the cache "cookbook-draft-images" beside the text draft (drafts.ts), so it
 * is still there if iOS closes the app before the recipe is saved. Removed
 * with the draft.
 */
import { APP_ID } from '../app-id.ts';
import type { CompressedImage } from '../backend/images.ts';
import { cacheKey, type OpenCache } from './image-cache.ts';

export const DRAFT_IMAGE_CACHE = `${APP_ID}-draft-images`;

export interface DraftImages {
  /** false if the device refused to store it; the image is then only in memory. */
  save(draftKey: string, image: CompressedImage): Promise<boolean>;
  load(draftKey: string): Promise<CompressedImage | null>;
  remove(draftKey: string): Promise<void>;
}

const keys = (draftKey: string) => ({ full: cacheKey(`draft/${draftKey}/full.jpg`), thumb: cacheKey(`draft/${draftKey}/thumb.jpg`) });
const jpeg = (blob: Blob) => new Response(blob, { headers: { 'Content-Type': 'image/jpeg' } });

export function createDraftImages(open: OpenCache): DraftImages {
  const api: DraftImages = {
    async save(draftKey, image) {
      const cache = await open();
      if (!cache) return false;
      const key = keys(draftKey);
      try {
        await cache.put(key.full, jpeg(image.full));
        await cache.put(key.thumb, jpeg(image.thumb));
        return true;
      } catch {
        await api.remove(draftKey);
        return false;
      }
    },
    async load(draftKey) {
      const cache = await open();
      if (!cache) return null;
      const key = keys(draftKey);
      try {
        const [full, thumb] = await Promise.all([cache.match(key.full), cache.match(key.thumb)]);
        return full && thumb ? { full: await full.blob(), thumb: await thumb.blob() } : null;
      } catch {
        return null;
      }
    },
    async remove(draftKey) {
      const cache = await open();
      if (!cache) return;
      const key = keys(draftKey);
      await Promise.all([cache.delete(key.full), cache.delete(key.thumb)]).catch(() => undefined);
    },
  };
  return api;
}
