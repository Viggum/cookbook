import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { formatAmount, formatIngredientLine, headingOf, parseAmount, parseIngredientLine, parseIngredients } from './ingredients.ts';
import { allUnits } from './units.ts';
import { realisticLine } from './test-lines.ts';

describe('A5 parsing examples', () => {
  // The table in REQUIREMENTS A5 "Jäsennyssäännöt", row by row.
  it.each([
    ['2 dl maitoa', 2, null, 'dl', 'maitoa'],
    ['1 1/2 dl sokeria', 1.5, null, 'dl', 'sokeria'],
    ['½ tl kardemummaa', 0.5, null, 'tl', 'kardemummaa'],
    ['2–3 rkl öljyä', 2, 3, 'rkl', 'öljyä'],
    ['0,5 l kermaa', 0.5, null, 'l', 'kermaa'],
    ['3 kananmunaa', 3, null, '', 'kananmunaa'],
    ['1 prk (200 g) ranskankermaa', 1, null, 'prk', '(200 g) ranskankermaa'],
    ['suolaa ja pippuria', null, null, '', 'suolaa ja pippuria'],
  ])('%s', (text, amount, amountMax, unit, name) => {
    expect(parseIngredientLine(text)).toEqual({ original: text, heading: false, group: '', amount, amountMax, unit, name });
  });

  it('Taikina: is a group heading', () => {
    expect(headingOf('Taikina:')).toBe('Taikina');
    expect(headingOf('2 dl maitoa')).toBeNull();
    expect(parseIngredients('Taikina:')).toEqual([
      { original: 'Taikina:', heading: true, group: 'Taikina', amount: null, amountMax: null, unit: '', name: '' },
    ]);
  });
});

describe('amounts (A5 rule 2)', () => {
  it.each([
    ['3', 3],
    ['0,5', 0.5],
    ['1.5', 1.5],
    ['1/2', 0.5],
    ['3/4', 0.75],
    ['1 1/2', 1.5],
    ['½', 0.5],
    ['¼', 0.25],
    ['¾', 0.75],
    ['⅓', 1 / 3],
    ['⅔', 2 / 3],
    ['1½', 1.5],
    ['1 ½', 1.5],
  ])('%s = %d', (text, value) => {
    expect(parseAmount(text)).toBe(value);
  });

  it.each(['1/0', '', ',5', '1,', 'x', '1e3', '1000000000000000'])('%j is not an amount', (text) => {
    expect(parseAmount(text)).toBeNull();
  });

  it.each([
    ['2-3 dl vettä', 2, 3, 'dl', 'vettä'],
    ['2–3 dl vettä', 2, 3, 'dl', 'vettä'],
    ['2 - 3 dl vettä', 2, 3, 'dl', 'vettä'],
    ['½–1 tl suolaa', 0.5, 1, 'tl', 'suolaa'],
    ['2—3 dl vettä', 2, 3, 'dl', 'vettä'], // em dash: iOS makes it of "--"
  ])('range %s', (text, amount, amountMax, unit, name) => {
    expect(parseIngredientLine(text)).toMatchObject({ amount, amountMax, unit, name });
  });
});

describe('units (A5 rule 3)', () => {
  it('recognises every listed unit', () => {
    for (const unit of allUnits()) expect(parseIngredientLine(`2 ${unit} jotain`).unit).toBe(unit);
  });

  it.each([
    ['2 Dl maitoa', 'dl', 'maitoa'],
    ['1 rkl. sokeria', 'rkl', 'sokeria'],
    ['1 tl, kardemummaa', 'tl', 'kardemummaa'],
    ['2dl maitoa', 'dl', 'maitoa'],
    ['1 ripaus suolaa', 'ripaus', 'suolaa'],
    ['1 mm inkivääriä', 'mm', 'inkivääriä'],
  ])('%s → unit %s', (text, unit, name) => {
    expect(parseIngredientLine(text)).toMatchObject({ amount: expect.any(Number), unit, name });
  });

  it('a word that is not a unit belongs to the ingredient', () => {
    expect(parseIngredientLine('4 isoa perunaa')).toMatchObject({ amount: 4, unit: '', name: 'isoa perunaa' });
    expect(parseIngredientLine('2 dl:n purkki')).toMatchObject({ amount: 2, unit: '', name: 'dl:n purkki' });
  });

  it('notes stay in the ingredient (A5 rule 4)', () => {
    expect(parseIngredientLine('1 kpl sipulia hienonnettuna')).toMatchObject({ unit: 'kpl', name: 'sipulia hienonnettuna' });
  });
});

describe('lines without an amount (A5 rule 5)', () => {
  it.each([
    'suolaa',
    'Koristeeksi persiljaa',
    '3kananmunaa',
    '1/0 x',
    '2(3) jotain',
    '  ',
    '10 000 g jauhoja', // space as a thousands separator: would scale to "7½ 000 g"
    '1 2 dl maitoa',
    '1/1 ½',
  ])('%j', (text) => {
    expect(parseIngredientLine(text)).toMatchObject({ amount: null, amountMax: null, unit: '', name: text.trim() });
  });
});

describe('parseIngredients', () => {
  it('applies headings to the following lines and skips empty lines', () => {
    const lines = parseIngredients('Taikina:\n2 dl maitoa\n\n1 tl suolaa\r\nTäyte: \n200 g juustoa');
    expect(lines.map((line) => [line.heading, line.group, line.original])).toEqual([
      [true, 'Taikina', 'Taikina:'],
      [false, 'Taikina', '2 dl maitoa'],
      [false, 'Taikina', '1 tl suolaa'],
      [true, 'Täyte', 'Täyte:'],
      [false, 'Täyte', '200 g juustoa'],
    ]);
  });

  it('keeps every heading, also consecutive ones and one at the end (A5: nothing is lost)', () => {
    const text = 'Taikina:\nTäyte:\n2 dl x\nKoristeluun:';
    expect(parseIngredients(text).map((line) => line.original).join('\n')).toBe(text);
  });

  it('keeps the original line as typed, trimmed', () => {
    expect(parseIngredients('   2  dl   maitoa  ')[0]?.original).toBe('2  dl   maitoa');
  });
});

describe('formatting', () => {
  it.each([
    [0.5, '½'],
    [1.5, '1½'],
    [1 / 3, '⅓'],
    [1 + 2 / 3, '1⅔'],
    [0.125, '0,125'],
    [2, '2'],
  ])('formatAmount(%d) = %s', (value, text) => {
    expect(formatAmount(value)).toBe(text);
  });

  it('rebuilds a line from its parts', () => {
    expect(formatIngredientLine(parseIngredientLine('1 1/2 dl sokeria'))).toBe('1½ dl sokeria');
    expect(formatIngredientLine(parseIngredientLine('2-3 rkl öljyä'))).toBe('2–3 rkl öljyä');
    expect(formatIngredientLine(parseIngredientLine('suolaa'))).toBe('suolaa');
  });
});

const sameParse = (text: string): void => {
  const first = parseIngredientLine(text);
  const again = parseIngredientLine(formatIngredientLine(first));
  expect({ ...again, original: '' }).toEqual({ ...first, original: '' });
};

describe('A5 property: nothing typed is lost', () => {
  it('the non-empty lines, trimmed, are exactly the originals', async () => {
    await fc.assert(
      fc.property(fc.array(fc.oneof(realisticLine, fc.string({ maxLength: 20 }), fc.constantFrom('Taikina:', 'Täyte :', '')), { maxLength: 8 }), (rows) => {
        const text = rows.join('\n');
        const kept = text.split(/\r?\n/).map((row) => row.trim()).filter((row) => row !== '');
        expect(parseIngredients(text).map((line) => line.original)).toEqual(kept);
      }),
    );
  });
});

describe('A5 property: a parsed and re-formatted line parses the same', () => {
  it('realistic lines', async () => {
    await fc.assert(fc.property(realisticLine, sameParse), { numRuns: 2000 });
  });

  it('arbitrary text', async () => {
    await fc.assert(fc.property(fc.string({ maxLength: 40 }), sameParse), { numRuns: 2000 });
    await fc.assert(
      fc.property(fc.stringMatching(/^[0-9 .,\/½¼¾⅓⅔–\-a-zA-Zäö]{0,20}$/), sameParse),
      { numRuns: 3000 },
    );
  });

  it('the original line is always kept', async () => {
    await fc.assert(
      fc.property(fc.string({ maxLength: 40 }), (text) => {
        expect(parseIngredientLine(text).original).toBe(text.trim());
      }),
    );
  });
});
