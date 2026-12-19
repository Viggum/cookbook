/** One search index for Koti and Reseptit, built again only when the recipes change (EV-03, decision 0006). */
import { createIndexCache } from '../core/list-filter.ts';
import type { Recipe } from '../core/recipe.ts';

export const recipeIndex = createIndexCache<Recipe>();
