import { describe, expect, it } from 'vitest';
import { parseIngredients } from './ingredients.ts';
import {
  emptyForm,
  formFromRecipe,
  ingredientsText,
  instructionSteps,
  recipeFromRow,
  recipeInputFromForm,
  recipeToRow,
  sameForm,
  sourceLink,
  uniqueTags,
  type RecipeForm,
} from './recipe.ts';

const row = {
  id: 'r1',
  title: 'Pannukakku',
  servings: 4,
  total_minutes: 90,
  category: 'jalkiruoat',
  ingredients: parseIngredients('Taikina:\n5 dl maitoa\n2 kananmunaa'),
  instructions: 'Sekoita.\n\nPaista.',
  tags: ['jälkiruoka'],
  source: null,
  image_path: null,
  thumb_path: null,
  created_by: 'u1',
  created_at: '2026-12-19T10:00:00.123456+00:00',
  updated_by: 'u2',
  updated_at: '2026-12-19T11:00:00.654321+00:00',
};

describe('recipeFromRow', () => {
  it('maps a database row and keeps updated_at exactly as given (VR-15)', () => {
    const recipe = recipeFromRow(row);
    expect(recipe).toMatchObject({ id: 'r1', title: 'Pannukakku', servings: 4, totalMinutes: 90, category: 'jalkiruoat', tags: ['jälkiruoka'], source: null, updatedBy: 'u2' });
    expect(recipe.updatedAt).toBe('2026-12-19T11:00:00.654321+00:00');
    expect(recipe.ingredients).toEqual(row.ingredients);
  });

  it('parses again an ingredient line of an unexpected shape, so it is not lost (A5)', () => {
    const recipe = recipeFromRow({ ...row, ingredients: [{ original: '2 dl maitoa', group: 'Taikina' }, 'roska', { amount: 2 }] });
    expect(recipe.ingredients).toEqual([
      { original: '2 dl maitoa', heading: false, group: 'Taikina', amount: 2, amountMax: null, unit: 'dl', name: 'maitoa' },
    ]);
  });

  it('reads the image only when both files are stored (VR-13)', () => {
    expect(recipeFromRow(row).image).toBeNull();
    expect(recipeFromRow({ ...row, image_path: 'r1/a.jpg', thumb_path: 'r1/a_thumb.jpg' }).image).toEqual({
      imagePath: 'r1/a.jpg',
      thumbPath: 'r1/a_thumb.jpg',
    });
    expect(recipeFromRow({ ...row, image_path: 'r1/a.jpg', thumb_path: null }).image).toBeNull();
    expect(recipeFromRow({ ...row, image_path: '', thumb_path: 'r1/a_thumb.jpg' }).image).toBeNull();
  });

  it('reads a row or backup made before V8 (no time, no category) as having neither (VR-22, VR-23)', () => {
    const { total_minutes: _time, category: _category, ...old } = row;
    expect(recipeFromRow(old)).toMatchObject({ totalMinutes: null, category: null });
  });

  it.each([
    ['time 0', { total_minutes: 0 }],
    ['time over 7 days', { total_minutes: 10081 }],
    ['time 1.5', { total_minutes: 1.5 }],
    ['time as text', { total_minutes: '90' }],
    ['an unknown category', { category: 'grilli' }],
    ['a category name instead of its id', { category: 'Jälkiruoat' }],
  ])('reads %s as none, so it is never written back', (_label, change) => {
    const recipe = recipeFromRow({ ...row, ...change });
    const field = 'category' in change ? 'category' : 'totalMinutes';
    expect(recipe[field]).toBeNull();
  });

  it('rejects a row without an id or timestamps', () => {
    expect(() => recipeFromRow({ ...row, id: undefined })).toThrow();
    expect(() => recipeFromRow({ ...row, updated_at: null })).toThrow();
    expect(() => recipeFromRow(null)).toThrow();
  });
});

describe('the edit form', () => {
  const form: RecipeForm = {
    title: '  Pannukakku ',
    servings: '6',
    time: ' 1 h 15 min ',
    category: 'jalkiruoat',
    ingredients: 'Taikina:\n5 dl maitoa\n\n2 kananmunaa',
    instructions: '  Sekoita.\n\nPaista. ',
    tags: ['Jälkiruoka', ' arki', 'jälkiruoka', ''],
    source: '  https://example.com/pannukakku ',
    image: 'keep',
  };

  it('builds the stored recipe (VR-08)', () => {
    const { input } = recipeInputFromForm(form);
    expect(input).toEqual({
      title: 'Pannukakku',
      servings: 6,
      totalMinutes: 75,
      category: 'jalkiruoat',
      ingredients: parseIngredients(form.ingredients),
      instructions: 'Sekoita.\n\nPaista.',
      tags: ['jälkiruoka', 'arki'],
      source: 'https://example.com/pannukakku',
    });
  });

  it.each([
    ['empty title', { title: '  ' }, 'title'],
    ['too long title', { title: 'x'.repeat(201) }, 'title'],
    ['servings 0', { servings: '0' }, 'servings'],
    ['servings 100', { servings: '100' }, 'servings'],
    ['servings 2,5', { servings: '2,5' }, 'servings'],
    ['servings empty', { servings: '' }, 'servings'],
    ['a time range', { time: '30–40 min' }, 'time'],
    ['an unreadable time', { time: 'puoli tuntia' }, 'time'],
    ['a time over 7 days', { time: '8 vrk' }, 'time'],
  ])('rejects %s', (_label, change, field) => {
    const result = recipeInputFromForm({ ...form, ...change });
    expect(result.input).toBeNull();
    expect(Object.keys(result.errors)).toEqual([field]);
  });

  it('defaults to 4 servings (VR-08)', () => {
    expect(emptyForm().servings).toBe('4');
  });

  it('an empty time and no category are stored as null (VR-22, VR-23)', () => {
    expect(recipeInputFromForm({ ...form, time: '  ', category: '' }).input).toMatchObject({ totalMinutes: null, category: null });
    expect(recipeInputFromForm({ ...form, category: 'tuntematon' }).input?.category).toBeNull();
    expect(emptyForm()).toMatchObject({ time: '', category: '' });
  });

  it('shows the errors of every field at once', () => {
    expect(Object.keys(recipeInputFromForm({ ...form, title: '', time: '0' }).errors)).toEqual(['title', 'time']);
  });

  it('turns an empty source into null', () => {
    expect(recipeInputFromForm({ ...form, source: '   ' }).input?.source).toBeNull();
  });

  it('round-trips a stored recipe through the form', () => {
    const recipe = recipeFromRow(row);
    const again = recipeInputFromForm(formFromRecipe(recipe)).input;
    expect(formFromRecipe(recipe)).toMatchObject({ time: '1 h 30 min', category: 'jalkiruoat' });
    expect(again).toEqual({
      title: recipe.title,
      servings: 4,
      totalMinutes: 90,
      category: 'jalkiruoat',
      ingredients: recipe.ingredients,
      instructions: recipe.instructions,
      tags: recipe.tags,
      source: null,
    });
    expect(formFromRecipe({ ...recipe, totalMinutes: null, category: null })).toMatchObject({ time: '', category: '' });
    expect(ingredientsText(recipe.ingredients)).toBe('Taikina:\n5 dl maitoa\n2 kananmunaa');
  });

  it('notices a changed form', () => {
    expect(sameForm(form, { ...form })).toBe(true);
    expect(sameForm(form, { ...form, tags: ['jälkiruoka'] })).toBe(false);
    expect(sameForm(form, { ...form, instructions: 'x' })).toBe(false);
    expect(sameForm(form, { ...form, image: 'new' })).toBe(false);
    expect(sameForm(form, { ...form, image: 'remove' })).toBe(false);
    expect(sameForm(form, { ...form, time: '75' })).toBe(false);
    expect(sameForm(form, { ...form, category: '' })).toBe(false);
  });

  it('keeps tags lower case and unique (A5, VR-17)', () => {
    expect(uniqueTags(['Kana', 'kana ', 'ARKI', ''])).toEqual(['kana', 'arki']);
  });
});

describe('recipeToRow (decision 0005)', () => {
  const input = recipeInputFromForm({ ...emptyForm(), title: 'Keitto' }).input!;

  it('leaves the image columns out when the image is kept, so an overwrite cannot bring back a removed file', () => {
    expect(recipeToRow(input)).not.toHaveProperty('image_path');
    expect(recipeToRow(input)).not.toHaveProperty('thumb_path');
  });

  it('always writes the time and the category, null when empty (VR-22, VR-23)', () => {
    expect(recipeToRow(input)).toMatchObject({ total_minutes: null, category: null });
    expect(recipeToRow({ ...input, totalMinutes: 40, category: 'keitot' })).toMatchObject({ total_minutes: 40, category: 'keitot' });
  });

  it('writes both columns for a new image and nulls for a removed one', () => {
    expect(recipeToRow({ ...input, image: { imagePath: 'r/a.jpg', thumbPath: 'r/a_thumb.jpg' } })).toMatchObject({
      image_path: 'r/a.jpg',
      thumb_path: 'r/a_thumb.jpg',
    });
    expect(recipeToRow({ ...input, image: null })).toMatchObject({ image_path: null, thumb_path: null });
  });
});

describe('instructionSteps (VR-11)', () => {
  it('splits paragraphs separated by empty lines into steps', () => {
    expect(instructionSteps('Sekoita jauhot.\nLisää maito.\n\n\nPaista.\r\n \r\nTarjoile.')).toEqual([
      'Sekoita jauhot.\nLisää maito.',
      'Paista.',
      'Tarjoile.',
    ]);
    expect(instructionSteps('  ')).toEqual([]);
  });
});

describe('sourceLink (TS-05)', () => {
  it.each([
    ['https://example.com/resepti', 'https://example.com/resepti'],
    ['HTTP://example.com', 'http://example.com/'],
    ['Äidin keittokirja s. 12', null],
    ['javascript:alert(1)', null],
    ['www.example.com', null],
    ['https://', null],
    [null, null],
  ])('%s → %s', (source, link) => {
    expect(sourceLink(source)).toBe(link);
  });
});
