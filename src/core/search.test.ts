import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { parseIngredients } from './ingredients.ts';
import { buildSearchIndex, normalizeForSearch, searchRecipes, tagCounts, type SearchableRecipe, type SortOrder } from './search.ts';

let created = 0;
function recipe(id: string, fields: Partial<Omit<SearchableRecipe, 'ingredients'>> & { ingredients?: string } = {}): SearchableRecipe {
  created += 1;
  return {
    id,
    title: fields.title ?? id,
    tags: fields.tags ?? [],
    ingredients: parseIngredients(fields.ingredients ?? ''),
    instructions: fields.instructions ?? '',
    source: fields.source ?? null,
    category: fields.category ?? null,
    createdAt: fields.createdAt ?? new Date(Date.UTC(2026, 0, 1, 0, created)).toISOString(),
  };
}

const ids = (recipes: readonly SearchableRecipe[]): string[] => recipes.map((r) => r.id);

function search(recipes: SearchableRecipe[], query: string, tags: string[] = [], order: SortOrder = 'alphabetical'): string[] {
  return ids(searchRecipes(buildSearchIndex(recipes), { query, tags, order }));
}

describe('HS-10: category', () => {
  const recipes = [
    recipe('a', { title: 'Lohikeitto', category: 'keitot', tags: ['kala'] }),
    recipe('b', { title: 'Lohipiirakka', category: 'leivonta', tags: ['kala'] }),
    recipe('c', { title: 'Kesäkeitto', category: 'keitot' }),
    recipe('d', { title: 'Lohisalaatti' }),
  ];
  const find = (options: { query?: string; tags?: string[]; category?: string | null }): string[] =>
    ids(searchRecipes(buildSearchIndex(recipes), { query: '', tags: [], order: 'alphabetical', ...options }));

  it('shows only the recipes of the selected category', () => {
    expect(find({ category: 'keitot' })).toEqual(['c', 'a']);
    expect(find({ category: 'juomat' })).toEqual([]);
  });

  it('works together with the text and the tags', () => {
    expect(find({ query: 'lohi', category: 'keitot' })).toEqual(['a']);
    expect(find({ tags: ['kala'], category: 'leivonta' })).toEqual(['b']);
    expect(find({ query: 'kesä', tags: ['kala'], category: 'keitot' })).toEqual([]);
  });

  it('shows every recipe, also those without a category, when none is selected', () => {
    expect(find({ category: null })).toHaveLength(4);
    expect(find({})).toHaveLength(4);
  });

  it('is not searched as text', () => {
    expect(find({ query: 'keitot' })).toEqual([]);
  });
});

describe('HS-01: fields searched', () => {
  const recipes = [
    recipe('a', { title: 'Lohikeitto' }),
    recipe('b', { ingredients: '500 g lohta' }),
    recipe('c', { instructions: 'Lisää lohi viimeisenä.' }),
    recipe('d', { tags: ['lohiruoat'] }),
    recipe('e', { source: 'https://example.com/lohi' }),
    recipe('f', { title: 'Pinaattikeitto' }),
  ];

  it('finds a word in the title, ingredients, instructions, tags and source', () => {
    expect(search(recipes, 'loh').sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('finds a group heading of the ingredients', () => {
    expect(search([recipe('g', { ingredients: 'Kastike:\n2 dl kermaa' })], 'kastike')).toEqual(['g']);
  });
});

describe('HS-02: case, Ä Ö Å and punctuation', () => {
  const recipes = [
    recipe('ä', { title: 'Pähkinäleipä' }),
    recipe('a', { title: 'Pahkinaleipa' }),
    recipe('å', { title: 'Åländsk pannkaka' }),
    recipe('p', { title: 'Kana-pasta, kermainen' }),
  ];

  it('ignores case', () => {
    expect(search(recipes, 'PÄHKINÄ')).toEqual(['ä']);
  });

  it('keeps Ä, Ö and Å as letters of their own', () => {
    expect(search(recipes, 'pahkina')).toEqual(['a']);
    expect(search(recipes, 'åländ')).toEqual(['å']);
    expect(search(recipes, 'aland')).toEqual([]);
  });

  it('treats a decomposed ä (a + combining mark) as ä', () => {
    expect(search(recipes, 'pa\u0308hkina\u0308')).toEqual(['ä']);
    expect(normalizeForSearch('A\u0308')).toBe('ä');
  });

  it('ignores punctuation and extra spaces', () => {
    expect(search(recipes, 'kanapasta')).toEqual(['p']);
    expect(search(recipes, '  kana-pasta,   KERMAINEN! ')).toEqual(['p']);
  });
});

describe('HS-03: inside words, every word must be found', () => {
  const recipes = [
    recipe('u', { title: 'Uuniperunat', tags: ['kasvis'] }),
    recipe('m', { title: 'Perunamuusi', ingredients: '1 kg perunoita\n2 dl maitoa' }),
  ];

  it('finds a word inside a compound word', () => {
    expect(search(recipes, 'peru').sort()).toEqual(['m', 'u']);
  });

  it('requires every word, from any field', () => {
    expect(search(recipes, 'peru maito')).toEqual(['m']);
    expect(search(recipes, 'peru kasvis')).toEqual(['u']);
    expect(search(recipes, 'peru kala')).toEqual([]);
  });
});

describe('HS-04: ranking', () => {
  const recipes = [
    recipe('ohje', { title: 'A', instructions: 'Lisää kana.' }),
    recipe('aines', { title: 'B', ingredients: '400 g kanaa' }),
    recipe('tagi', { title: 'C', tags: ['kana'] }),
    recipe('nimi2', { title: 'Kanakeitto' }),
    recipe('nimi1', { title: 'Kanacurry' }),
    recipe('lähde', { title: 'D', source: 'Kanakirja' }),
  ];

  it('title matches first, then tags, ingredients, instructions; source last; alphabetical inside a group', () => {
    expect(search(recipes, 'kana')).toEqual(['nimi1', 'nimi2', 'tagi', 'aines', 'ohje', 'lähde']);
  });

  it('uses the chosen order inside a group', () => {
    expect(search(recipes, 'kana', [], 'newest')).toEqual(['nimi1', 'nimi2', 'tagi', 'aines', 'ohje', 'lähde']);
    const newestFirst = [recipe('vanha', { title: 'Kana 1', createdAt: '2026-01-01T00:00:00Z' }), recipe('uusi', { title: 'Kana 2', createdAt: '2026-06-01T00:00:00Z' })];
    expect(search(newestFirst, 'kana', [], 'newest')).toEqual(['uusi', 'vanha']);
    expect(search(newestFirst, 'kana', [], 'alphabetical')).toEqual(['vanha', 'uusi']);
  });

  it('ranks a recipe by its weakest word', () => {
    const both = [recipe('x', { title: 'Kanacurry', ingredients: '4 dl kookosmaitoa' }), recipe('y', { title: 'Kana kookos' })];
    expect(search(both, 'kana kookos')).toEqual(['y', 'x']);
  });

  it('sorts titles the Finnish way (Ä and Ö after Z) and numbers by value', () => {
    const titles = [recipe('1', { title: 'Ömmeltävä' }), recipe('2', { title: 'Zucchini' }), recipe('3', { title: 'Äidin pulla' }), recipe('4', { title: 'Annos 10' }), recipe('5', { title: 'Annos 9' })];
    expect(search(titles, '')).toEqual(['5', '4', '2', '3', '1']);
  });
});

describe('HS-05 and HS-06: tags', () => {
  const recipes = [
    recipe('1', { title: 'Kanakeitto', tags: ['keitto', 'kana'] }),
    recipe('2', { title: 'Lohikeitto', tags: ['keitto', 'kala'] }),
    recipe('3', { title: 'Kanasalaatti', tags: ['kana', 'salaatti'] }),
  ];

  it('requires every selected tag', () => {
    expect(search(recipes, '', ['keitto'])).toEqual(['1', '2']);
    expect(search(recipes, '', ['keitto', 'kana'])).toEqual(['1']);
    expect(search(recipes, '', ['keitto', 'salaatti'])).toEqual([]);
  });

  it('matches tags whatever their case', () => {
    expect(search(recipes, '', ['KEITTO'])).toEqual(['1', '2']);
  });

  it('combines text search and tags', () => {
    expect(search(recipes, 'kana', ['keitto'])).toEqual(['1']);
  });
});

describe('HS-07: empty search', () => {
  it('returns every recipe in the chosen order', () => {
    const recipes = [recipe('b', { title: 'B' }), recipe('a', { title: 'A' }), recipe('c', { title: 'C' })];
    expect(search(recipes, '')).toEqual(['a', 'b', 'c']);
    expect(search(recipes, '  ,  ', [], 'newest')).toEqual(['c', 'a', 'b']);
  });
});

describe('HS-08: tag counts', () => {
  it('lists tags by number of recipes, then alphabetically', () => {
    const recipes = [recipe('1', { tags: ['keitto', 'kana'] }), recipe('2', { tags: ['keitto', 'kala'] }), recipe('3', { tags: ['Kana', 'arki'] })];
    expect(tagCounts(recipes)).toEqual([
      { tag: 'kana', count: 2 },
      { tag: 'keitto', count: 2 },
      { tag: 'arki', count: 1 },
      { tag: 'kala', count: 1 },
    ]);
  });

  it('counts a recipe once even if a tag repeats', () => {
    expect(tagCounts([recipe('1', { tags: ['kana', 'KANA'] })])).toEqual([{ tag: 'kana', count: 1 }]);
  });
});

const words = ['kana', 'lohi', 'peruna', 'pähkinä', 'Åland', 'keitto', 'salaatti', 'kerma', 'öljy', 'uuni'];
const recipeArb = fc
  .record({
    title: fc.array(fc.constantFrom(...words), { maxLength: 3 }).map((w) => w.join(' ')),
    tags: fc.uniqueArray(fc.constantFrom('arki', 'juhla', 'kasvis', 'keitto'), { maxLength: 3 }),
    ingredients: fc.array(fc.constantFrom(...words), { maxLength: 3 }).map((w) => w.map((x) => `1 dl ${x}`).join('\n')),
    instructions: fc.array(fc.constantFrom(...words), { maxLength: 4 }).map((w) => w.join('. ')),
  });
const recipesArb = fc.array(recipeArb, { maxLength: 12 }).map((list) => list.map((fields, i) => recipe(`r${i}`, fields)));
const queryArb = fc.array(fc.constantFrom(...words, 'ka', 'ä', 'NA', '-', ','), { maxLength: 3 }).map((w) => w.join(' '));
const tagsArb = fc.uniqueArray(fc.constantFrom('arki', 'juhla', 'kasvis', 'keitto'), { maxLength: 2 });

describe('A6 properties', () => {
  it('results are recipes that have every selected tag and every query word', async () => {
    await fc.assert(
      fc.property(recipesArb, queryArb, tagsArb, (recipes, query, tags) => {
        const found = searchRecipes(buildSearchIndex(recipes), { query, tags, order: 'newest' });
        expect(new Set(ids(found)).size).toBe(found.length);
        for (const r of found) {
          for (const tag of tags) expect(r.tags).toContain(tag);
          const text = normalizeForSearch([r.title, r.tags.join(' '), r.ingredients.map((l) => l.original).join(' '), r.instructions].join(' '));
          for (const word of normalizeForSearch(query).split(' ').filter(Boolean)) expect(text).toContain(word);
        }
      }),
    );
  });

  it('adding a word or a tag never adds results', async () => {
    await fc.assert(
      fc.property(recipesArb, queryArb, fc.constantFrom(...words), tagsArb, (recipes, query, word, tags) => {
        const index = buildSearchIndex(recipes);
        const base = new Set(ids(searchRecipes(index, { query, tags: [], order: 'newest' })));
        for (const id of ids(searchRecipes(index, { query: `${query} ${word}`, tags: [], order: 'newest' }))) expect(base.has(id)).toBe(true);
        for (const id of ids(searchRecipes(index, { query, tags, order: 'newest' }))) expect(base.has(id)).toBe(true);
      }),
    );
  });

  it('case does not change the results, and the order only changes their order', async () => {
    await fc.assert(
      fc.property(recipesArb, queryArb, (recipes, query) => {
        const index = buildSearchIndex(recipes);
        const lower = ids(searchRecipes(index, { query: query.toLowerCase(), tags: [], order: 'newest' }));
        expect(ids(searchRecipes(index, { query: query.toUpperCase(), tags: [], order: 'newest' }))).toEqual(lower);
        expect(ids(searchRecipes(index, { query, tags: [], order: 'alphabetical' })).sort()).toEqual([...lower].sort());
      }),
    );
  });
});
