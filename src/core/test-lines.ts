/** fast-check generators shared by the core tests (not a test file itself). */
import * as fc from 'fast-check';
import { allUnits } from './units.ts';

/** Realistic lines: an amount in any of the A5 forms, maybe a unit, and words. */
export const realisticLine = fc
  .tuple(
    fc.oneof(
      fc.nat({ max: 2000 }).map(String),
      fc.tuple(fc.nat({ max: 50 }), fc.integer({ min: 1, max: 99 }), fc.constantFrom(',', '.')).map(([a, b, sep]) => `${a}${sep}${b}`),
      fc.tuple(fc.integer({ min: 1, max: 9 }), fc.integer({ min: 1, max: 9 })).map(([a, b]) => `${a}/${b}`),
      fc.tuple(fc.integer({ min: 1, max: 5 }), fc.integer({ min: 1, max: 3 }), fc.integer({ min: 2, max: 4 })).map(([w, a, b]) => `${w} ${a}/${b}`),
      fc.tuple(fc.option(fc.integer({ min: 1, max: 5 }), { nil: undefined }), fc.constantFrom('½', '¼', '¾', '⅓', '⅔')).map(([w, c]) => `${w ?? ''}${c}`),
      fc.tuple(fc.integer({ min: 1, max: 5 }), fc.integer({ min: 6, max: 9 }), fc.constantFrom('-', '–', ' - ')).map(([a, b, d]) => `${a}${d}${b}`),
    ),
    fc.option(fc.constantFrom(...allUnits()), { nil: undefined }),
    fc.array(fc.constantFrom('maitoa', 'sokeria', '(200 g)', 'hienonnettuna', 'öljyä', 'Å', 'x.', '-', '½'), { maxLength: 4 }),
  )
  .map(([amount, unit, words]) => [amount, unit, ...words].filter((part) => part !== undefined).join(' '));
