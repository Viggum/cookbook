/**
 * The main categories (VR-23, decision 0008): one per recipe, or none. The
 * list is data in categories.json: the id is what the database stores (its
 * check constraint in supabase/migrations/004_time_and_category.sql lists the
 * same ids), the name is what the app shows.
 */
import list from './categories.json' with { type: 'json' };

export interface Category {
  id: string;
  name: string;
}

export const CATEGORIES: readonly Category[] = list;

const names = new Map(CATEGORIES.map((category) => [category.id, category.name]));

/** True for an id in the list; anything else (an id of a newer version, a hand-edited backup) is not a category here. */
export function isCategory(value: unknown): value is string {
  return typeof value === 'string' && names.has(value);
}

/** The shown name, or null for no category or an unknown id. */
export function categoryName(id: string | null): string | null {
  return id === null ? null : (names.get(id) ?? null);
}
