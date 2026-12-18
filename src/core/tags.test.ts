import { expect, it } from 'vitest';
import { splitTagInput, tagSuggestions } from './tags.ts';

it('splits typed tags at commas and keeps the part still being typed', () => {
  expect(splitTagInput('Kana, arki,')).toEqual({ complete: ['kana', 'arki'], rest: '' });
  expect(splitTagInput('kana, ar')).toEqual({ complete: ['kana'], rest: ' ar' });
  expect(splitTagInput('kana')).toEqual({ complete: [], rest: 'kana' });
  expect(splitTagInput(',,')).toEqual({ complete: [], rest: '' });
});

const inUse = [
  { tag: 'arki', count: 5 },
  { tag: 'kana', count: 3 },
  { tag: 'kala', count: 2 },
  { tag: 'jälkiruoka', count: 1 },
];

it('suggests tags in use that contain the typed text, most used first (VR-17)', () => {
  expect(tagSuggestions(inUse, 'ka', [])).toEqual(['kana', 'kala', 'jälkiruoka']); // inside words too, like HS-03
  expect(tagSuggestions(inUse, 'KAN', [])).toEqual(['kana']);
  expect(tagSuggestions(inUse, 'ä', [])).toEqual(['jälkiruoka']);
  expect(tagSuggestions(inUse, 'a', [])).toEqual(['arki', 'kana', 'kala', 'jälkiruoka']);
  expect(tagSuggestions(inUse, 'kalat', [])).toEqual([]);
});

it('leaves out chosen tags and limits the list', () => {
  expect(tagSuggestions(inUse, '', ['Arki'])).toEqual(['kana', 'kala', 'jälkiruoka']);
  expect(tagSuggestions(inUse, '', [], 2)).toEqual(['arki', 'kana']);
});
