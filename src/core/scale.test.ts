import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { parseIngredientLine } from './ingredients.ts';
import { realisticLine } from './test-lines.ts';
import { formatRounded, roundAmount, roundedValue, scaleAmount, scaleIngredientLine, scaleIngredientParts } from './scale.ts';

const scale = (text: string, from: number, to: number): string => scaleIngredientLine(parseIngredientLine(text), from, to);

describe('A5 scaling examples', () => {
  // The table in REQUIREMENTS A5 "Esimerkit (testitapauksia)", row by row.
  it.each([
    ['2 dl maitoa', 4, 6, '3 dl maitoa'],
    ['1 tl suolaa', 4, 2, '½ tl suolaa'],
    ['1 rkl voita', 4, 3, '¾ rkl voita'],
    ['0,5 dl kermaa', 4, 6, '¾ dl kermaa'],
    ['3 kananmunaa', 4, 6, '4½ kananmunaa'],
    ['1 kpl sipulia', 4, 1, '¼ kpl sipulia'],
    ['1 kpl sipulia', 4, 3, '¾ kpl sipulia'],
    ['2–3 valkosipulinkynttä', 2, 4, '4–6 valkosipulinkynttä'],
    ['250 g jauhelihaa', 4, 6, '375 g jauhelihaa'],
    ['400 g perunoita', 4, 3, '300 g perunoita'],
    ['1,5 l vettä', 4, 6, '2,3 l vettä'],
    ['suolaa', 4, 8, 'suolaa'],
  ])('%s, %d → %d: %s', (line, from, to, shown) => {
    expect(scale(line, from, to)).toBe(shown);
  });
});

describe('scaling rules (A5)', () => {
  it('shows the original line with the recipe’s own servings', () => {
    expect(scale('1 1/2 dl  sokeria', 4, 4)).toBe('1 1/2 dl  sokeria');
  });

  it('rounds halves up despite floating-point error (A5)', () => {
    expect(scale('0,7 g hiivaa', 4, 2)).toBe('0,4 g hiivaa'); // 0.35
    expect(scale('2,9 l vettä', 2, 1)).toBe('1,5 l vettä'); // 1.45
  });

  it('does not scale amounts in brackets', () => {
    expect(scale('1 prk (200 g) ranskankermaa', 2, 4)).toBe('2 prk (200 g) ranskankermaa');
  });

  it('rounds spoon measures to quarters, shown as fractions', () => {
    expect(scale('1 dl sokeria', 4, 5)).toBe('1¼ dl sokeria'); // 1.25
    expect(scale('1 tl suolaa', 3, 4)).toBe('1¼ tl suolaa'); // 1.333 → nearest ¼
  });

  it.each([
    // [value, kind, shown]
    [1.333, 'spoon', '1¼'],
    [1.375, 'spoon', '1½'], // exactly between: halves round up
    [0.1, 'spoon', '¼'], // never zero
    [0.1, 'count', '¼'], // never zero
    [0.75, 'count', '¾'], // counts to quarters too (0.8.1)
    [0.667, 'count', '¾'],
    [1.125, 'count', '1¼'], // exactly between: halves round up
    [2.25, 'metric', '2,3'], // A5 example
    [0.35, 'metric', '0,4'], // 0.35 / 0.1 = 3.4999999999999996 in floating point
    [1.45, 'metric', '1,5'],
    [4.35, 'metric', '4,4'],
    [9.96, 'metric', '10'],
    [0.04, 'metric', '0,1'], // never zero
    [10.5, 'metric', '11'],
    [100, 'metric', '100'],
    [102.5, 'metric', '105'],
    [101, 'metric', '100'],
    [2.0, 'metric', '2'], // no ",0"
  ] as const)('%d (%s) → %s', (value, kind, shown) => {
    expect(formatRounded(roundAmount(value, kind))).toBe(shown);
  });

  it('rejects servings that are not positive', () => {
    expect(() => scale('1 dl maitoa', 0, 4)).toThrow(RangeError);
  });
});

const servings = fc.integer({ min: 1, max: 99 });

describe('A5 mandatory property tests', () => {
  it('with factor 1 the result is the original line', async () => {
    await fc.assert(
      fc.property(fc.oneof(realisticLine, fc.string({ maxLength: 30 })), servings, (text, n) => {
        const line = parseIngredientLine(text);
        expect(scaleIngredientLine(line, n, n)).toBe(line.original);
      }),
    );
  });

  it('lines without an amount do not change', async () => {
    await fc.assert(
      fc.property(fc.string({ maxLength: 30 }), servings, servings, (text, from, to) => {
        const line = parseIngredientLine(text);
        fc.pre(line.amount === null);
        expect(scaleIngredientLine(line, from, to)).toBe(line.original);
      }),
    );
  });

  it('an amount above zero never scales to zero', async () => {
    await fc.assert(
      fc.property(realisticLine, servings, servings, (text, from, to) => {
        const line = parseIngredientLine(text);
        fc.pre(line.amount !== null && line.amount > 0);
        expect(roundedValue(scaleAmount(line.amount!, line.unit, from, to))).toBeGreaterThan(0);
        expect(parseIngredientLine(scaleIngredientLine(line, from, to)).amount).toBeGreaterThan(0);
      }),
      { numRuns: 2000 },
    );
  });

  it('more servings never give a smaller amount', async () => {
    await fc.assert(
      fc.property(realisticLine, servings, servings, servings, (text, from, a, b) => {
        const line = parseIngredientLine(text);
        fc.pre(line.amount !== null);
        const [small, large] = a <= b ? [a, b] : [b, a];
        for (const amount of [line.amount!, line.amountMax ?? line.amount!]) {
          expect(roundedValue(scaleAmount(amount, line.unit, from, large))).toBeGreaterThanOrEqual(
            roundedValue(scaleAmount(amount, line.unit, from, small)),
          );
        }
      }),
      { numRuns: 2000 },
    );
  });

  it('the shown line parses back to the rounded amount and the same unit and ingredient', async () => {
    await fc.assert(
      fc.property(realisticLine, servings, servings, (text, from, to) => {
        const line = parseIngredientLine(text);
        fc.pre(line.amount !== null && from !== to);
        const shown = parseIngredientLine(scaleIngredientLine(line, from, to));
        expect(shown.amount).toBe(roundedValue(scaleAmount(line.amount!, line.unit, from, to)));
        expect([shown.unit, shown.name]).toEqual([line.unit, line.name]);
      }),
      { numRuns: 2000 },
    );
  });
});

describe('amount column of the recipe view (V6)', () => {
  const parts = (text: string, from: number, to: number) => scaleIngredientParts(parseIngredientLine(text), from, to);

  it.each([
    ['2 dl maitoa', 4, 4, '2 dl', 'maitoa'],
    ['1 1/2 dl  sokeria', 4, 4, '1 1/2 dl', 'sokeria'],
    ['1 tl, kardemummaa', 4, 4, '1 tl,', 'kardemummaa'],
    ['3 kananmunaa', 4, 4, '3', 'kananmunaa'],
    ['2 dl', 4, 4, '2 dl', ''],
    ['2 dl maitoa', 4, 6, '3 dl', 'maitoa'],
    ['2–3 valkosipulinkynttä', 2, 4, '4–6', 'valkosipulinkynttä'],
    ['1 prk (200 g) ranskankermaa', 2, 4, '2 prk', '(200 g) ranskankermaa'],
    ['2 dl', 4, 6, '3 dl', ''],
    ['suolaa ja pippuria', 4, 8, '', 'suolaa ja pippuria'],
  ])('%s, %d → %d: [%s] [%s]', (line, from, to, amount, text) => {
    expect(parts(line, from, to)).toEqual({ amount, text });
  });

  it('joined, the parts are the line scaleIngredientLine shows (the original with factor 1, spaces aside)', async () => {
    await fc.assert(
      fc.property(fc.oneof(realisticLine, fc.string({ maxLength: 30 })), servings, servings, (text, from, to) => {
        const line = parseIngredientLine(text);
        const { amount, text: rest } = scaleIngredientParts(line, from, to);
        const joined = [amount, rest].filter((part) => part !== '').join(' ');
        const squeeze = (value: string): string => value.replace(/\s+/g, ' ');
        expect(squeeze(joined)).toBe(squeeze(scaleIngredientLine(line, from, to)));
        if (from !== to) expect(joined).toBe(scaleIngredientLine(line, from, to));
        expect(amount === '').toBe(line.amount === null);
      }),
      { numRuns: 2000 },
    );
  });

  it('shows a stored line whole when its ingredient is not the end of the line', () => {
    const line = { ...parseIngredientLine('2 dl maitoa'), name: 'kermaa' };
    expect(scaleIngredientParts(line, 4, 4)).toEqual({ amount: '', text: '2 dl maitoa' });
  });

  it('shows a stored line whole when its ingredient is only the end of a word', () => {
    const line = { ...parseIngredientLine('2 dl kuohukerma'), name: 'kerma' };
    expect(scaleIngredientParts(line, 4, 4)).toEqual({ amount: '', text: '2 dl kuohukerma' });
  });
});
