import { describe, expect, it } from 'vitest';
import { BENCHMARK_STEPS, sampleRecipes } from './sample-recipes.ts';
import { buildSearchIndex, searchRecipes } from './search.ts';

describe('sample recipes for EV-03', () => {
  const recipes = sampleRecipes(500);

  it('gives 500 recipes with unique ids, the same every time', () => {
    expect(recipes).toHaveLength(500);
    expect(new Set(recipes.map((r) => r.id)).size).toBe(500);
    expect(sampleRecipes(500)).toEqual(recipes);
  });

  it('look like real recipes: ingredients, steps and tags', () => {
    for (const recipe of recipes) {
      expect(recipe.ingredients.length).toBeGreaterThanOrEqual(3);
      expect(recipe.instructions.split('\n\n').length).toBeGreaterThanOrEqual(2);
      expect(recipe.tags.length).toBeGreaterThanOrEqual(1);
      expect(recipe.image?.thumbPath).toMatch(/_thumb\.jpg$/); // the cards take the thumbnail path
    }
  });

  it('every measured step shows recipes, and the last ones the whole list', () => {
    const index = buildSearchIndex(recipes);
    const hits = BENCHMARK_STEPS.map((step) => searchRecipes(index, step).length);
    for (const [i, count] of hits.entries()) expect(count, JSON.stringify(BENCHMARK_STEPS[i])).toBeGreaterThan(0);
    expect(hits.at(-1)).toBe(500);
    expect(Math.min(...hits)).toBeLessThan(100); // typing narrows the list for real
  });
});
