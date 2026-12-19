/**
 * Makes the two JPEG files of a chosen photo on the phone (VR-12, EV-04):
 * the image (longer side at most 1600 px, target under 400 kB) and the
 * thumbnail (400 px, under 40 kB). createImageBitmap decodes the iPhone's
 * formats and turns the photo upright (B2); sizes and qualities come from
 * src/core/images.ts.
 */
import type { CompressedImage } from '../backend/images.ts';
import {
  encodeWithinLimit,
  fitWithin,
  IMAGE_MAX_SIDE,
  IMAGE_QUALITIES,
  IMAGE_TARGET_BYTES,
  THUMB_MAX_BYTES,
  THUMB_MAX_SIDE,
  THUMB_QUALITIES,
  UPLOAD_MAX_BYTES,
  type Size,
} from '../core/images.ts';

export interface PreparedImage extends CompressedImage {
  /** Pixel sizes, shown in the form; unknown for an image restored from a draft. */
  size?: Size;
  thumbSize?: Size;
}

/** The photo could not be read or made small enough; the message is shown as such. */
export class ImageError extends Error {}

function drawScaled(source: CanvasImageSource, size: Size): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (!context) throw new ImageError('Kuvaa ei voitu käsitellä tällä laitteella.');
  context.fillStyle = '#ffffff'; // JPEG has no transparency: a transparent PNG gets a white background
  context.fillRect(0, 0, size.width, size.height);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, size.width, size.height);
  return canvas;
}

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new ImageError('Kuvaa ei voitu pakata.'))), 'image/jpeg', quality),
  );
}

export async function compressImage(file: Blob): Promise<PreparedImage> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new ImageError('Kuvaa ei voitu lukea. Kokeile toista kuvaa.');
  }
  const canvases: HTMLCanvasElement[] = [];
  try {
    const size = fitWithin(bitmap.width, bitmap.height, IMAGE_MAX_SIDE);
    const image = drawScaled(bitmap, size);
    canvases.push(image);
    bitmap.close(); // the full-resolution photo is no longer needed
    const thumbSize = fitWithin(size.width, size.height, THUMB_MAX_SIDE);
    const thumbCanvas = drawScaled(image, thumbSize);
    canvases.push(thumbCanvas);

    const full = await encodeWithinLimit((quality) => toJpeg(image, quality), IMAGE_QUALITIES, IMAGE_TARGET_BYTES);
    if (full.size > UPLOAD_MAX_BYTES) throw new ImageError('Kuva on liian suuri tallennettavaksi. Kokeile toista kuvaa.');
    const thumb = await encodeWithinLimit((quality) => toJpeg(thumbCanvas, quality), THUMB_QUALITIES, THUMB_MAX_BYTES);
    return { full, thumb, size, thumbSize };
  } finally {
    bitmap.close();
    // iOS frees canvas memory reliably only when the canvas is made empty.
    for (const canvas of canvases) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}
