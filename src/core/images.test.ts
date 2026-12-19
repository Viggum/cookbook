import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { encodeWithinLimit, fitWithin, formatKilobytes, IMAGE_MAX_SIDE, imageFilesFor, THUMB_MAX_SIDE } from './images.ts';

describe('fitWithin (EV-04)', () => {
  it('scales an iPhone photo to 1600 px and its thumbnail to 400 px on the longer side', () => {
    expect(fitWithin(4032, 3024, IMAGE_MAX_SIDE)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3024, 4032, IMAGE_MAX_SIDE)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin(1600, 1200, THUMB_MAX_SIDE)).toEqual({ width: 400, height: 300 });
  });

  it('never scales a small image up', () => {
    expect(fitWithin(800, 600, IMAGE_MAX_SIDE)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(1600, 1600, IMAGE_MAX_SIDE)).toEqual({ width: 1600, height: 1600 });
  });

  it('keeps the longer side within the limit, the shape and at least 1 px (property)', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 20000 }), fc.integer({ min: 1, max: 20000 }), fc.integer({ min: 1, max: 4000 }), (w, h, max) => {
        const size = fitWithin(w, h, max);
        expect(Math.max(size.width, size.height)).toBeLessThanOrEqual(Math.max(max, 1));
        expect(size.width).toBeGreaterThanOrEqual(1);
        expect(size.height).toBeGreaterThanOrEqual(1);
        expect(size.width).toBeLessThanOrEqual(w);
        expect(size.height).toBeLessThanOrEqual(h);
        if (Math.max(w, h) > max) expect(Math.max(size.width, size.height)).toBe(max);
        // Shape kept to within rounding of the shorter side (or its 1 px floor).
        const shorter = Math.min(size.width, size.height);
        const expected = (Math.min(w, h) * Math.max(size.width, size.height)) / Math.max(w, h);
        expect(Math.abs(shorter - Math.max(1, expected))).toBeLessThanOrEqual(0.5 + 1e-9);
      }),
    );
  });
});

describe('encodeWithinLimit (EV-04)', () => {
  const fakeEncoder = (sizes: Record<number, number>) => {
    const tried: number[] = [];
    const encode = async (quality: number) => {
      tried.push(quality);
      return { quality, size: sizes[quality]! };
    };
    return { encode, tried };
  };

  it('returns the best quality that fits and stops trying', async () => {
    const { encode, tried } = fakeEncoder({ 0.9: 500, 0.8: 390, 0.7: 300 });
    expect(await encodeWithinLimit(encode, [0.9, 0.8, 0.7], 400)).toEqual({ quality: 0.8, size: 390 });
    expect(tried).toEqual([0.9, 0.8]);
  });

  it('accepts a size exactly at the limit', async () => {
    const { encode } = fakeEncoder({ 0.9: 400 });
    expect((await encodeWithinLimit(encode, [0.9], 400)).quality).toBe(0.9);
  });

  it('returns the smallest result when none fits', async () => {
    const { encode, tried } = fakeEncoder({ 0.9: 700, 0.8: 520, 0.7: 560 });
    expect(await encodeWithinLimit(encode, [0.9, 0.8, 0.7], 400)).toEqual({ quality: 0.8, size: 520 });
    expect(tried).toEqual([0.9, 0.8, 0.7]);
  });
});

it('names both files under the recipe with the same new uuid (B3)', () => {
  expect(imageFilesFor('r1', 'u1')).toEqual({ imagePath: 'r1/u1.jpg', thumbPath: 'r1/u1_thumb.jpg' });
});

it('shows sizes in kilobytes of 1000 bytes, rounded up', () => {
  expect(formatKilobytes(399_001)).toBe('400 kt');
  expect(formatKilobytes(400_000)).toBe('400 kt');
  expect(formatKilobytes(1)).toBe('1 kt');
});
