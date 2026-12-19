/**
 * Image sizes, JPEG quality choice and file names (VR-12, VR-13, EV-04, B3) as
 * pure functions. The browser part (decode, canvas, JPEG) is in
 * src/views/compress-image.ts.
 */

/** EV-04: longer side of the image at most 1600 px, size target under 400 kB. */
export const IMAGE_MAX_SIDE = 1600;
export const IMAGE_TARGET_BYTES = 400_000;
/** EV-04: longer side of the thumbnail 400 px, size under 40 kB. */
export const THUMB_MAX_SIDE = 400;
export const THUMB_MAX_BYTES = 40_000;
/** The bucket refuses larger files (supabase/migrations/002_storage.sql). */
export const UPLOAD_MAX_BYTES = 1_048_576;

/** JPEG qualities tried from best to smallest until the file is under its limit (decision 0005). */
export const IMAGE_QUALITIES = [0.85, 0.8, 0.75, 0.7, 0.6, 0.5] as const;
export const THUMB_QUALITIES = [0.8, 0.7, 0.6, 0.5] as const;

export interface Size {
  width: number;
  height: number;
}

/** Scales down so that the longer side is at most `maxSide`; never scales up, keeps the shape, at least 1 px. */
export function fitWithin(width: number, height: number, maxSide: number): Size {
  const longer = Math.max(width, height);
  if (longer <= maxSide) return { width, height };
  const scale = maxSide / longer;
  return {
    width: width >= height ? maxSide : Math.max(1, Math.round(width * scale)),
    height: height > width ? maxSide : Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Encodes with each quality in turn (best first) and returns the first result
 * of at most `maxBytes`; if none fits, the smallest one tried.
 */
export async function encodeWithinLimit<T extends { size: number }>(
  encode: (quality: number) => Promise<T>,
  qualities: readonly number[],
  maxBytes: number,
): Promise<T> {
  if (qualities.length === 0) throw new Error('No JPEG qualities to try');
  let smallest: T | null = null;
  for (const quality of qualities) {
    const result = await encode(quality);
    if (result.size <= maxBytes) return result;
    if (smallest === null || result.size < smallest.size) smallest = result;
  }
  return smallest!;
}

/** The two stored files of one image; a recipe has both or neither (B3: image_path, thumb_path). */
export interface ImageFiles {
  imagePath: string;
  thumbPath: string;
}

/** B3: "<recipe id>/<uuid>.jpg" and "<recipe id>/<uuid>_thumb.jpg"; a changed image always gets a new uuid. */
export function imageFilesFor(recipeId: string, uuid: string): ImageFiles {
  return { imagePath: `${recipeId}/${uuid}.jpg`, thumbPath: `${recipeId}/${uuid}_thumb.jpg` };
}

/** "312 kt" for the size line of the edit form (1 kt = 1000 bytes, as in EV-04). */
export function formatKilobytes(bytes: number): string {
  return `${Math.ceil(bytes / 1000)} kt`;
}
