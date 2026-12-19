import { describe, expect, it } from 'vitest';
import { cardTagLine, servingsText, servingsWord, titleInitial } from './card.ts';

describe('card tag line (VR-03)', () => {
  it.each([
    [[], ''],
    [['arki'], 'arki'],
    [['arki', 'kala'], 'arki, kala'],
    [['arki', 'kala', 'perinne'], 'arki, kala +1'],
    [['kesä', 'marjat', 'perinne', 'vieraille', 'helppo', 'pakaste'], 'kesä, marjat +4'],
  ])('%j → %s', (tags, line) => {
    expect(cardTagLine(tags)).toBe(line);
  });
});

describe('initial of a recipe without a photo', () => {
  it.each([
    ['karjalanpaisti', 'K'],
    ['äidin pähkinäkakku', 'Ä'],
    ['”Mummon” kakku', 'M'],
    ['  åländsk pannkaka', 'Å'],
    ['7 minuutin munat', '7'],
    ['…', '…'],
    ['', ''],
  ])('%s → %s', (title, initial) => {
    expect(titleInitial(title)).toBe(initial);
  });
});

it('servings text', () => {
  expect(servingsText(1)).toBe('1 annos');
  expect(servingsText(4)).toBe('4 annosta');
  expect(servingsWord(1)).toBe('annos');
  expect(servingsWord(2)).toBe('annosta');
});
