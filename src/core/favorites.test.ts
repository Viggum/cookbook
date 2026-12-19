import { describe, expect, it } from 'vitest';
import { favoriteRecipes } from './favorites.ts';
import { buildSearchIndex } from './search.ts';

const recipe = (id: string, title: string, createdAt: string) => ({
  id,
  title,
  tags: [],
  ingredients: [],
  instructions: '',
  source: null,
  category: null,
  createdAt,
});

describe('favourite recipes (VR-24)', () => {
  const index = buildSearchIndex([
    recipe('a', 'Äidin pulla', '2026-12-03T10:00:00Z'),
    recipe('b', 'Lohikeitto', '2026-12-01T10:00:00Z'),
    recipe('c', 'Karjalanpaisti', '2026-12-02T10:00:00Z'),
    recipe('d', 'Omenapiirakka', '2026-12-04T10:00:00Z'),
  ]);

  it('lists only the favourites, in A–Ö order (Ä after Ö), not by age', () => {
    expect(favoriteRecipes(index, new Set(['a', 'b', 'd'])).map((r) => r.title)).toEqual(['Lohikeitto', 'Omenapiirakka', 'Äidin pulla']);
  });

  it('skips the favourite of a recipe that is no longer stored', () => {
    expect(favoriteRecipes(index, new Set(['c', 'gone'])).map((r) => r.id)).toEqual(['c']);
  });

  it('is empty without favourites', () => {
    expect(favoriteRecipes(index, new Set())).toEqual([]);
  });
});
