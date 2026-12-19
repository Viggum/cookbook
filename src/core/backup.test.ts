import * as fc from 'fast-check';
import { zipSync, strToU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import {
  BACKUP_FORMAT,
  BackupFormatError,
  backupFileName,
  backupImagePaths,
  backupJson,
  formatFileSize,
  isJpeg,
  mapUserId,
  missingRecipes,
  isBackupOwner,
  parseBackup,
  readBackupZip,
  RECIPES_FILE,
  writeBackupZip,
} from './backup.ts';
import { imageFilesFor } from './images.ts';
import { parseIngredients } from './ingredients.ts';
import { recipeFromRow, recipeToStoredRow, type Recipe } from './recipe.ts';
import { realisticLine } from './test-lines.ts';

const U1 = '11111111-1111-4111-8111-111111111111';
const U2 = '22222222-2222-4222-8222-222222222222';
const R1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const R2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const IMG = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

function recipe(id: string, extra: Partial<Recipe> = {}): Recipe {
  return {
    id,
    title: 'Pannukakku',
    servings: 4,
    totalMinutes: 45,
    category: 'jalkiruoat',
    ingredients: parseIngredients('Taikina:\n5 dl maitoa\n2 kananmunaa\nsuolaa'),
    instructions: 'Sekoita.\n\nPaista.',
    tags: ['jälkiruoka', 'arki'],
    source: 'https://example.com/pannari',
    image: null,
    createdBy: U1,
    createdAt: '2026-12-19T10:00:00.123456+00:00',
    updatedBy: U2,
    updatedAt: '2026-12-19T11:00:00.654321+00:00',
    ...extra,
  };
}

const members = new Map([
  [U1, 'Anna'],
  [U2, 'Ville'],
]);
const NOW = new Date('2026-12-19T12:00:00Z');
/** The user who makes the backup, without favourites (U1). */
const NO_FAVORITES = { userId: U1, favorites: new Set<string>() };
/** How such a file reads back. */
const OWNER_NONE = { userId: U1, favorites: new Set<string>() };

/** A backup JSON with these recipe rows as they would be stored. */
const fileWith = (rows: unknown[]): unknown => ({ ...backupJson([], members, NOW, '0.5.0', NO_FAVORITES), recipes: rows });

describe('recipeToStoredRow', () => {
  it('is the inverse of recipeFromRow, times kept to the microsecond', () => {
    const withImage = recipe(R1, { image: imageFilesFor(R1, IMG) });
    expect(recipeFromRow(recipeToStoredRow(withImage))).toEqual(withImage);
    expect(recipeToStoredRow(withImage)).toMatchObject({
      id: R1,
      image_path: `${R1}/${IMG}.jpg`,
      thumb_path: `${R1}/${IMG}_thumb.jpg`,
      created_at: '2026-12-19T10:00:00.123456+00:00',
      updated_by: U2,
    });
  });
});

describe('isBackupOwner (decision 0012)', () => {
  const N1 = '33333333-3333-4333-8333-333333333333';
  const N2 = '44444444-4444-4444-8444-444444444444';
  const here = new Map([
    [N1, 'Anna'],
    [N2, 'Ville'],
  ]);

  it('is the same user id in the same project', () => {
    expect(isBackupOwner(U1, members, members, U1)).toBe(true);
    expect(isBackupOwner(U2, members, members, U1)).toBe(false); // the other member's file
  });

  it('is the member with the same display name in another project', () => {
    expect(isBackupOwner(U1, members, here, N1)).toBe(true);
    expect(isBackupOwner(U2, members, here, N1)).toBe(false);
  });

  it('never falls back to the user who restores', () => {
    expect(isBackupOwner(U1, new Map(), here, N1)).toBe(false); // the name is not in the file
    expect(isBackupOwner(U1, members, new Map([[N1, 'Pekka'], [N2, 'Ville']]), N1)).toBe(false); // no such name here
    expect(isBackupOwner(U1, members, new Map([[N1, 'Anna'], [N2, 'Anna']]), N1)).toBe(false); // the name is shared
  });
});

describe('backup file (VR-18)', () => {
  it('gives back the same recipes, members and image files', () => {
    const recipes = [recipe(R1, { image: imageFilesFor(R1, IMG) }), recipe(R2, { title: 'Äidin "kakku" <b>', source: null })];
    const images = new Map([
      [`${R1}/${IMG}.jpg`, JPEG],
      [`${R1}/${IMG}_thumb.jpg`, new Uint8Array([0xff, 0xd8, 0xff, 9])],
    ]);
    const zip = writeBackupZip(backupJson(recipes, members, NOW, '0.5.0', NO_FAVORITES), images);
    const contents = readBackupZip(zip);
    const parsed = parseBackup(contents.json);
    expect(parsed).toEqual({ recipes, members, invalid: 0, owner: OWNER_NONE });
    expect(contents.images).toEqual(images);
    expect(contents.json).toMatchObject({ format: BACKUP_FORMAT, version: 3, exported_at: '2026-12-19T12:00:00.000Z', app_version: '0.5.0', exported_by: U1 });
  });

  it('keeps any recipe text exactly (property)', async () => {
    const anyRecipe = fc.record({
      title: fc.string({ minLength: 1, maxLength: 200 }),
      servings: fc.integer({ min: 1, max: 99 }),
      lines: fc.array(fc.oneof(realisticLine, fc.string({ maxLength: 40 })), { maxLength: 12 }),
      instructions: fc.string({ maxLength: 300 }),
      tags: fc.array(fc.string({ minLength: 1, maxLength: 20 }), { maxLength: 4 }),
      source: fc.option(fc.string({ minLength: 1, maxLength: 80 })),
    });
    await fc.assert(
      fc.property(anyRecipe, ({ lines, ...fields }) => {
        const original = recipe(R1, { ...fields, ingredients: parseIngredients(lines.join('\n')) });
        const parsed = parseBackup(readBackupZip(writeBackupZip(backupJson([original], members, NOW, '0.5.0', NO_FAVORITES), new Map())).json);
        expect(parsed.recipes).toEqual([original]);
      }),
      { numRuns: 200 },
    );
  });

  it('lists the image files of the recipes that have one', () => {
    expect(backupImagePaths([recipe(R1, { image: imageFilesFor(R1, IMG) }), recipe(R2)])).toEqual([`${R1}/${IMG}.jpg`, `${R1}/${IMG}_thumb.jpg`]);
  });

  it('refuses a file that is not a backup of this app', () => {
    expect(() => readBackupZip(new Uint8Array([1, 2, 3, 4]))).toThrow(BackupFormatError);
    expect(() => readBackupZip(zipSync({ 'other.json': strToU8('{}') }))).toThrow(BackupFormatError);
    expect(() => readBackupZip(zipSync({ [RECIPES_FILE]: strToU8('not json') }))).toThrow(BackupFormatError);
    expect(() => parseBackup({ format: 'something-else', version: 1, recipes: [] })).toThrow(BackupFormatError);
    expect(() => parseBackup([])).toThrow(BackupFormatError);
  });

  it('asks to update the app for a backup of a newer format', () => {
    expect(() => parseBackup({ format: BACKUP_FORMAT, version: 4, recipes: [] })).toThrow(/uudemmalla/);
  });

  it('stores the time and the category of each recipe (V8, version 2 on)', () => {
    const json = backupJson([recipe(R1)], members, NOW, '0.8.0', NO_FAVORITES);
    expect(json.recipes[0]).toMatchObject({ total_minutes: 45, category: 'jalkiruoat' });
  });

  it('reads a version 1 file (before V8): its recipes have no time and no category, and it has no favourites', () => {
    const { exported_by: _by, favorites: _favorites, ...old } = backupJson([recipe(R1)], members, NOW, '0.5.0', NO_FAVORITES);
    const v1 = { ...old, version: 1, recipes: old.recipes.map(({ total_minutes: _time, category: _category, ...row }) => row) };
    expect(parseBackup(v1)).toEqual({ recipes: [recipe(R1, { totalMinutes: null, category: null })], members, invalid: 0, owner: null });
  });

  it('reads a version 2 file (V8): times and categories, no favourites', () => {
    const { exported_by: _by, favorites: _favorites, ...v3 } = backupJson([recipe(R1)], members, NOW, '0.8.1', NO_FAVORITES);
    expect(parseBackup({ ...v3, version: 2 })).toEqual({ recipes: [recipe(R1)], members, invalid: 0, owner: null });
  });

  it('restores a time or category the database would refuse as none, keeping the recipe', () => {
    const file = backupJson([recipe(R1)], members, NOW, '0.8.0', NO_FAVORITES);
    const edited = { ...file, recipes: [{ ...file.recipes[0], total_minutes: 99999, category: 'grilli' }] };
    expect(parseBackup(edited)).toEqual({ recipes: [recipe(R1, { totalMinutes: null, category: null })], members, invalid: 0, owner: OWNER_NONE });
  });

  it('version 3 stores who made it and their favourites among the recipes of the file (V9)', () => {
    const json = backupJson([recipe(R1), recipe(R2)], members, NOW, '0.9.0', { userId: U2, favorites: new Set([R2, 'not-in-the-file']) });
    expect(json).toMatchObject({ version: 3, exported_by: U2, favorites: [R2] });
    expect(parseBackup(json).owner).toEqual({ userId: U2, favorites: new Set([R2]) });
  });

  it('ignores favourites that are not valid recipes of the file, and favourites without a valid owner', () => {
    const json = backupJson([recipe(R1), recipe(R2)], members, NOW, '0.9.0', NO_FAVORITES);
    const broken = { ...json, recipes: [json.recipes[0], { ...json.recipes[1], servings: 0 }], favorites: [R1, R2, 7, 'x'] };
    expect(parseBackup(broken).owner).toEqual({ userId: U1, favorites: new Set([R1]) });
    expect(parseBackup({ ...json, favorites: [R1], exported_by: 'someone' }).owner).toBeNull();
    expect(parseBackup({ ...json, favorites: 'R1' }).owner).toEqual({ userId: U1, favorites: new Set() });
  });

  it('does not unpack other files or images larger than the bucket accepts', () => {
    const zip = zipSync({
      [RECIPES_FILE]: strToU8(JSON.stringify(fileWith([]))),
      'images/a/b.jpg': JPEG,
      'images/a/c.png': JPEG,
      'images/a/big.jpg': new Uint8Array(1_048_577),
      'muu.txt': strToU8('x'),
    });
    expect([...readBackupZip(zip).images.keys()]).toEqual(['a/b.jpg']);
  });

  it.each([
    ['servings out of range', { servings: 0 }],
    ['servings not an integer', { servings: 2.5 }],
    ['empty title', { title: '' }],
    ['title over 200 characters', { title: 'x'.repeat(201) }],
    ['id not a uuid', { id: 'r1' }],
    ['creator not a uuid', { created_by: 'u1' }],
    ['bad time', { updated_at: 'eilen' }],
    ['time Postgres would not take', { created_at: 'Thu, 01 Jan 2026 10:00:00 GMT' }],
    ['image in another recipe folder', { image_path: `${R2}/${IMG}.jpg`, thumb_path: `${R2}/${IMG}_thumb.jpg` }],
    ['image path climbing out of its folder', { image_path: `${R1}/../${IMG}.jpg`, thumb_path: `${R1}/../${IMG}_thumb.jpg` }],
    ['thumbnail of another image', { image_path: `${R1}/${IMG}.jpg`, thumb_path: `${R1}/${U1}_thumb.jpg` }],
  ])('skips a recipe that cannot be restored: %s', (_label, change) => {
    const parsed = parseBackup(fileWith([{ ...recipeToStoredRow(recipe(R1)), ...change }, recipeToStoredRow(recipe(R2))]));
    expect(parsed.recipes.map((r) => r.id)).toEqual([R2]);
    expect(parsed.invalid).toBe(1);
  });

  it('counts a repeated id once and the repeat as invalid', () => {
    const parsed = parseBackup(fileWith([recipeToStoredRow(recipe(R1)), recipeToStoredRow(recipe(R1, { title: 'Toinen' }))]));
    expect(parsed.recipes.map((r) => r.title)).toEqual(['Pannukakku']);
    expect(parsed.invalid).toBe(1);
  });
});

describe('restore rules (decision 0007)', () => {
  it('restores only the recipes that are not stored', () => {
    expect(missingRecipes([recipe(R1), recipe(R2)], new Set([R1])).map((r) => r.id)).toEqual([R2]);
  });

  it('keeps a member id, matches others by display name, and gives the rest to the user who restores', () => {
    const N1 = '33333333-3333-4333-8333-333333333333';
    const N2 = '44444444-4444-4444-8444-444444444444';
    const here = new Map([
      [U1, 'Anna'],
      [N2, 'Ville'],
    ]);
    const map = mapUserId(new Map([...members, [N1, 'Entinen']]), here, U1);
    expect(map(U1)).toBe(U1);
    expect(map(U2)).toBe(N2);
    expect(map(N1)).toBe(U1);
    expect(map('55555555-5555-4555-8555-555555555555')).toBe(U1);
  });

  it('does not guess when two members share the display name', () => {
    const N1 = '33333333-3333-4333-8333-333333333333';
    const N2 = '44444444-4444-4444-8444-444444444444';
    const map = mapUserId(members, new Map([[N1, 'Ville'], [N2, 'Ville']]), N1);
    expect(map(U2)).toBe(N1);
  });

  it('recognises a JPEG by its first bytes', () => {
    expect(isJpeg(JPEG)).toBe(true);
    expect(isJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
    expect(isJpeg(new Uint8Array([0xff, 0xd8]))).toBe(false);
  });
});

describe('names and sizes', () => {
  it('names the file by the local date', () => {
    expect(backupFileName(new Date(2026, 0, 5, 23, 59))).toBe('reseptikirja-2026-01-05.zip');
  });

  it('shows small files in kilobytes and large ones in megabytes', () => {
    expect(formatFileSize(85_000)).toBe('85 kt');
    expect(formatFileSize(3_420_000)).toBe('3,4 Mt');
  });
});
