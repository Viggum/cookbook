/**
 * The unit list (A5 rule 3) and the rounding type of each unit (A5, scaling).
 * The list itself is data in units.json, so a unit can be added without code
 * changes: put it under the type whose rounding it should follow.
 */
import units from './units.json' with { type: 'json' };

/** spoon and count: nearest ¼ · metric: by size (A5 scaling table; counts were nearest ½ before 0.8.1). */
export type UnitKind = 'spoon' | 'count' | 'metric';

const KINDS: readonly UnitKind[] = ['spoon', 'count', 'metric'];

const kindByUnit = new Map<string, UnitKind>(KINDS.flatMap((kind) => units[kind].map((unit) => [unit, kind] as const)));

/** The unit in its listed form, or null if the word is not a unit. Case is ignored ("Dl" → "dl"). */
export function findUnit(word: string): string | null {
  const unit = word.toLocaleLowerCase('fi');
  return kindByUnit.has(unit) ? unit : null;
}

/** Lines without a unit round like counted items (A5). */
export function unitKind(unit: string): UnitKind {
  return kindByUnit.get(unit) ?? 'count';
}

export function allUnits(): string[] {
  return [...kindByUnit.keys()];
}
