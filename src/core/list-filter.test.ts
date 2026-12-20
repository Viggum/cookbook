import { describe, expect, it } from 'vitest';
import { addTag, canSelect, chooseCategory, clearFilter, countText, createIndexCache, EMPTY_FILTER, filterBadge, isFiltering, removeTag, removeTagQuestion, showText, tagChoices, toggleTag, type ListFilter } from './list-filter.ts';
import { buildSearchIndex, searchRecipes, type SearchableRecipe } from './search.ts';

function recipe(id: string, tags: string[], title = id): SearchableRecipe {
  return { id, title, tags, ingredients: [], instructions: '', source: null, createdAt: '2026-01-01T00:00:00Z' };
}

describe('filter state', () => {
  it('starts newest first with nothing selected (VR-03)', () => {
    expect(EMPTY_FILTER).toEqual({ query: '', tags: [], order: 'newest', category: null });
    expect(isFiltering(EMPTY_FILTER)).toBe(false);
  });

  it('counts text or tags as filtering, but not the order or spaces only', () => {
    expect(isFiltering({ ...EMPTY_FILTER, query: 'kana' })).toBe(true);
    expect(isFiltering({ ...EMPTY_FILTER, query: '   ' })).toBe(false);
    expect(isFiltering({ ...EMPTY_FILTER, tags: ['kana'] })).toBe(true);
    expect(isFiltering({ ...EMPTY_FILTER, order: 'alphabetical' })).toBe(false);
  });

  it('adds a tag once, in its stored form (HS-05)', () => {
    let filter = addTag(EMPTY_FILTER, ' Kana ');
    filter = addTag(filter, 'pasta');
    filter = addTag(filter, 'KANA');
    expect(filter.tags).toEqual(['kana', 'pasta']);
    expect(addTag(EMPTY_FILTER, '  ').tags).toEqual([]);
  });

  it('removes one tag and keeps the others (HS-05)', () => {
    const filter: ListFilter = { ...EMPTY_FILTER, tags: ['kana', 'pasta', 'arki'] };
    expect(removeTag(filter, 'pasta').tags).toEqual(['kana', 'arki']);
  });

  it('Tyhjennä clears text, tags and category but keeps the order (HS-07, HS-10)', () => {
    const filter: ListFilter = { query: 'kana', tags: ['arki'], order: 'alphabetical', category: 'keitot' };
    expect(clearFilter(filter)).toEqual({ query: '', tags: [], order: 'alphabetical', category: null });
  });

  it('never changes the filter it was given', () => {
    const filter: ListFilter = { query: 'kana', tags: ['arki'], order: 'newest', category: 'keitot' };
    const copy = structuredClone(filter);
    addTag(filter, 'pasta');
    removeTag(filter, 'arki');
    clearFilter(filter);
    expect(filter).toEqual(copy);
  });
});

describe('category (HS-10)', () => {
  it('narrows the list, so the count shows hits', () => {
    expect(isFiltering({ ...EMPTY_FILTER, category: 'keitot' })).toBe(true);
  });

  it('selects one category; the same again, or Kaikki, shows every category', () => {
    const soups = chooseCategory(EMPTY_FILTER, 'keitot');
    expect(soups.category).toBe('keitot');
    expect(chooseCategory(soups, 'leivonta').category).toBe('leivonta');
    expect(chooseCategory(soups, 'keitot').category).toBeNull();
    expect(chooseCategory(soups, null).category).toBeNull();
    expect(chooseCategory(EMPTY_FILTER, null).category).toBeNull();
  });

  it('keeps the text, tags and order when the category changes', () => {
    const filter: ListFilter = { query: 'lohi', tags: ['kala'], order: 'alphabetical', category: null };
    expect(chooseCategory(filter, 'keitot')).toEqual({ ...filter, category: 'keitot' });
  });

  it('is not counted on the filter button: it shows on its own row', () => {
    expect(filterBadge({ ...EMPTY_FILTER, category: 'keitot' })).toBe(0);
  });
});

describe('tag menu of the filter sheet (HS-08, decisions 0006, 0009 and 0013)', () => {
  const [a, b, c, d] = [
    recipe('a', ['kana', 'arki']),
    recipe('b', ['kana', 'juhla']),
    recipe('c', ['kasvis', 'arki']),
    recipe('d', ['kana', 'arki', 'pasta']),
  ] as const;
  const recipes = [a, b, c, d];

  it('without a search counts all recipes, most used first, ties alphabetically', () => {
    expect(tagChoices(recipes, recipes, [])).toEqual([
      { tag: 'arki', count: 3, total: 3, selected: false },
      { tag: 'kana', count: 3, total: 3, selected: false },
      { tag: 'juhla', count: 1, total: 1, selected: false },
      { tag: 'kasvis', count: 1, total: 1, selected: false },
      { tag: 'pasta', count: 1, total: 1, selected: false },
    ]);
  });

  it('counts only the shown recipes, keeps the order of all recipes and the tags with 0', () => {
    // e.g. a search that shows b and d: pasta 1, arki 1 (only d), kasvis 0.
    expect(tagChoices(recipes, [b, d], [])).toEqual([
      { tag: 'arki', count: 1, total: 3, selected: false },
      { tag: 'kana', count: 2, total: 3, selected: false },
      { tag: 'juhla', count: 1, total: 1, selected: false },
      { tag: 'kasvis', count: 0, total: 1, selected: false },
      { tag: 'pasta', count: 1, total: 1, selected: false },
    ]);
  });

  it('the count of an unselected tag is the number of hits selecting it gives', () => {
    const index = buildSearchIndex(recipes);
    const filter: ListFilter = { ...EMPTY_FILTER, tags: ['arki'] };
    const shown = searchRecipes(index, filter);
    for (const choice of tagChoices(recipes, shown, filter.tags)) {
      expect(choice.count).toBe(searchRecipes(index, addTag(filter, choice.tag)).length);
    }
  });

  it('keeps the selected tags in their place, marked, counted from the shown recipes', () => {
    const shown = [d]; // kana + pasta selected
    expect(tagChoices(recipes, shown, ['KANA', 'pasta'])).toEqual([
      { tag: 'arki', count: 1, total: 3, selected: false },
      { tag: 'kana', count: 1, total: 3, selected: true },
      { tag: 'juhla', count: 0, total: 1, selected: false },
      { tag: 'kasvis', count: 0, total: 1, selected: false },
      { tag: 'pasta', count: 1, total: 1, selected: true },
    ]);
  });

  it('a tag with no hits cannot be selected, a selected one can always be removed', () => {
    expect(canSelect({ tag: 'kasvis', count: 0, total: 1, selected: false })).toBe(false);
    expect(canSelect({ tag: 'kasvis', count: 1, total: 1, selected: false })).toBe(true);
    // A search with no hits: the selected tag shows 0 but is still a way back.
    expect(canSelect({ tag: 'kana', count: 0, total: 3, selected: true })).toBe(true);
  });

  it('a tag button selects the tag and removes it on the second tap (HS-05)', () => {
    const once = toggleTag({ ...EMPTY_FILTER, tags: ['arki'] }, 'Kana');
    expect(once.tags).toEqual(['arki', 'kana']);
    expect(toggleTag(once, 'kana').tags).toEqual(['arki']);
  });

  it('the removal question names the tag and the number of recipes it changes (VR-17)', () => {
    expect(removeTagQuestion('pasta', 24)).toBe('Poistetaanko tagi ”pasta” 24 reseptistä? Reseptit säilyvät, vain tagi poistuu niistä.');
  });
});

describe('filter button and sheet texts (V6)', () => {
  it('the badge counts the selected tags and a non-default order', () => {
    expect(filterBadge(EMPTY_FILTER)).toBe(0);
    expect(filterBadge({ ...EMPTY_FILTER, query: 'kana' })).toBe(0);
    expect(filterBadge({ ...EMPTY_FILTER, tags: ['a', 'b'] })).toBe(2);
    expect(filterBadge({ ...EMPTY_FILTER, tags: ['a'], order: 'alphabetical' })).toBe(2);
  });

  it('the close button tells the number of recipes shown', () => {
    expect(showText(0)).toBe('Näytä 0 reseptiä');
    expect(showText(1)).toBe('Näytä 1 resepti');
    expect(showText(12)).toBe('Näytä 12 reseptiä');
  });
});

describe('count text (HS-07)', () => {
  it('shows recipes without a filter and hits with one', () => {
    expect(countText(1, false)).toBe('1 resepti');
    expect(countText(45, false)).toBe('45 reseptiä');
    expect(countText(0, true)).toBe('Ei osumia');
    expect(countText(1, true)).toBe('1 osuma');
    expect(countText(12, true)).toBe('12 osumaa');
  });
});

describe('index cache (EV-03)', () => {
  it('builds the index once per map and again when the map changes', () => {
    const indexFor = createIndexCache<SearchableRecipe>();
    const first = new Map([['a', recipe('a', [], 'Kanakeitto')]]);
    const index = indexFor(first);
    expect(indexFor(first)).toBe(index);

    const second = new Map(first).set('b', recipe('b', [], 'Kanapasta'));
    const next = indexFor(second);
    expect(next).not.toBe(index);
    expect(searchRecipes(next, { ...EMPTY_FILTER, query: 'kana', order: 'alphabetical' }).map((r) => r.id)).toEqual(['a', 'b']);
  });
});
