import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { pasteIntoRow, rowMark, rowsFromText, textFromRows } from './ingredient-rows.ts';
import { parseIngredients } from './ingredients.ts';
import { realisticLine } from './test-lines.ts';

/** Text with line breaks of every kind, empty and blank lines, and realistic ingredient lines. */
const lines = fc.array(fc.oneof(realisticLine, fc.constantFrom('', '  ', 'Taikina:', ' Täyte: '), fc.string({ maxLength: 12 })), { maxLength: 8 });
// The old text area gave the parser only \n (browsers normalise it) and the clipboard may add \r\n;
// a lone \r (rows split on it, the parser does not) is covered by the paste examples.
const text = fc.tuple(lines, fc.constantFrom('\n', '\r\n')).map(([parts, lineBreak]) => parts.join(lineBreak));
/** One row as an input holds it: no line breaks. */
const row = fc.oneof(realisticLine, fc.string({ maxLength: 20 }).map((s) => s.replace(/[\r\n]/g, ' ')));

describe('rows and text', () => {
  it('one row per non-empty line, as typed', () => {
    expect(rowsFromText('Taikina:\n5 dl maitoa\n\n  \n2 kananmunaa ')).toEqual(['Taikina:', '5 dl maitoa', '2 kananmunaa ']);
    expect(rowsFromText('')).toEqual([]);
    expect(rowsFromText('1 dl\r\n2 dl\r3 dl')).toEqual(['1 dl', '2 dl', '3 dl']);
  });

  it('text of the rows: trimmed, empty rows left out', () => {
    expect(textFromRows(['Taikina:', ' 5 dl maitoa ', '', '   ', '2 kananmunaa'])).toBe('Taikina:\n5 dl maitoa\n2 kananmunaa');
    expect(textFromRows([''])).toBe('');
  });

  it('a stored text survives the rows unchanged (opening the form is not a change)', () => {
    // The stored text is the trimmed original lines joined (ingredientsText, A5).
    const stored = 'Taikina:\n5 dl maitoa\n2 kananmunaa\nsuolaa';
    expect(textFromRows(rowsFromText(stored))).toBe(stored);
  });

  it('property: the rows parse to the same ingredient lines as the text (A5)', () => {
    fc.assert(
      fc.property(text, (t) => {
        expect(parseIngredients(textFromRows(rowsFromText(t)))).toEqual(parseIngredients(t));
      }),
    );
  });

  it('property: the text of the rows is stable', () => {
    fc.assert(
      fc.property(fc.array(row, { maxLength: 8 }), (rows) => {
        const once = textFromRows(rows);
        expect(textFromRows(rowsFromText(once))).toBe(once);
      }),
    );
  });
});

describe('pasting several lines', () => {
  it('a single line is pasted by the field itself', () => {
    expect(pasteIntoRow('2 dl', 4, 4, ' maitoa')).toBeNull();
  });

  it('a recipe copied from elsewhere becomes rows', () => {
    expect(pasteIntoRow('', 0, 0, 'Taikina:\n5 dl maitoa\n\n2 kananmunaa\n')).toEqual({
      rows: ['Taikina:', '5 dl maitoa', '2 kananmunaa', ''],
      caretRow: 3,
      caret: 0,
    });
    expect(pasteIntoRow('', 0, 0, '1 tl suolaa\r\n½ tl pippuria')).toEqual({ rows: ['1 tl suolaa', '½ tl pippuria'], caretRow: 1, caret: 13 });
    expect(pasteIntoRow('', 0, 0, '1 dl\r2 dl')).toEqual({ rows: ['1 dl', '2 dl'], caretRow: 1, caret: 4 });
  });

  it('the pasted text replaces the selection, and the rest of the row follows the last pasted line', () => {
    // "2 dl [maitoa]" with "kermaa\n1 tl suolaa" pasted over the selection.
    expect(pasteIntoRow('2 dl maitoa', 5, 11, 'kermaa\n1 tl suolaa')).toEqual({ rows: ['2 dl kermaa', '1 tl suolaa'], caretRow: 1, caret: 11 });
    // Caret in the middle: the text after it moves to the end of the last pasted line.
    expect(pasteIntoRow('ab', 1, 1, 'X\nY')).toEqual({ rows: ['aX', 'Yb'], caretRow: 1, caret: 1 });
  });

  it('property: pasting into a row gives the same lines as pasting into one text area', () => {
    fc.assert(
      fc.property(row, fc.nat(), fc.nat(), text, (value, a, b, pasted) => {
        const start = Math.min(a, b) % (value.length + 1);
        const end = Math.max(start, Math.max(a, b) % (value.length + 1));
        const result = pasteIntoRow(value, start, end, pasted);
        const whole = value.slice(0, start) + pasted + value.slice(end);
        if (result === null) {
          expect(pasted).not.toMatch(/[\r\n]/);
          return;
        }
        expect(textFromRows(result.rows)).toBe(textFromRows(rowsFromText(whole)));
        // No row holds a line break, and the caret is right after the pasted text.
        for (const r of result.rows) expect(r).not.toMatch(/[\r\n]/);
        const pastedEnd = (value.slice(0, start) + pasted).split(/\r\n|\r|\n/).pop()!;
        expect(result.rows[result.caretRow]!.slice(0, result.caret)).toBe(pastedEnd);
      }),
    );
  });
});

describe('the mark at the end of a row (VR-09)', () => {
  it.each([
    ['2 dl maitoa', '2 dl'],
    ['1 1/2 dl sokeria', '1½ dl'],
    ['½ tl kardemummaa', '½ tl'],
    ['2–3 rkl öljyä', '2–3 rkl'],
    ['2-3 rkl öljyä', '2–3 rkl'],
    ['0,5 l kermaa', '½ l'], // the canonical form, as the V2 preview showed it: the reading, not the typing
    ['1,25 dl vettä', '1¼ dl'],
    ['0,3 l mehua', '0,3 l'],
    ['3 kananmunaa', '3'],
    ['1 prk (200 g) ranskankermaa', '1 prk'],
  ])('%s → %s', (line, mark) => {
    expect(rowMark(line)).toEqual({ kind: 'amount', text: mark });
  });

  it('a line without an amount has no mark: it does not scale', () => {
    expect(rowMark('suolaa ja pippuria')).toEqual({ kind: 'none' });
    expect(rowMark('3kananmunaa')).toEqual({ kind: 'none' });
    expect(rowMark('')).toEqual({ kind: 'none' });
    expect(rowMark('   ')).toEqual({ kind: 'none' });
  });

  it('a line ending with a colon is a heading', () => {
    expect(rowMark('Taikina:')).toEqual({ kind: 'heading' });
    expect(rowMark(' Täyte: ')).toEqual({ kind: 'heading' });
  });

  it('property: a mark is shown exactly for the lines that scale', () => {
    fc.assert(
      fc.property(row, (r) => {
        const [line] = parseIngredients(r);
        const mark = rowMark(r);
        if (line === undefined) expect(mark.kind).toBe('none');
        else if (line.heading) expect(mark.kind).toBe('heading');
        else expect(mark.kind === 'amount').toBe(line.amount !== null);
      }),
    );
  });
});
