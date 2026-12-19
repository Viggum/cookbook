/**
 * Scaling ingredient amounts to another number of servings (A5, VR-06).
 * Pure functions: scaling never changes the stored recipe.
 *
 * Rounding is done in whole steps (quarters, halves, tenths, ones, fives), so
 * the shown text is built from integers and floating-point noise never shows.
 */
import type { IngredientLine } from './ingredients.ts';
import { unitKind, type UnitKind } from './units.ts';

/**
 * Guards "half rounds up" against floating-point error: 0.35 / 0.1 is
 * 3.4999999999999996, not 3.5, which would show 0,3 instead of 0,4 (A5:
 * "Pyöristys tehdään niin, ettei liukulukuvirhe muuta tulosta"). Real amounts
 * have few decimals, so no true value lies this close below a half step.
 */
const EPSILON = 1e-9;

/** A rounded amount as a whole number of steps of a given size. */
export interface RoundedAmount {
  steps: number;
  step: 0.25 | 0.5 | 0.1 | 1 | 5;
}

function roundToSteps(value: number, step: RoundedAmount['step']): RoundedAmount {
  let steps = Math.floor(value / step + 0.5 + EPSILON); // halves round up
  if (steps === 0 && value > 0) steps = 1; // never rounds to zero: show the smallest step
  return { steps, step };
}

/** Rounds a scaled amount by the unit's type (A5 scaling table). */
export function roundAmount(value: number, kind: UnitKind): RoundedAmount {
  if (kind === 'spoon') return roundToSteps(value, 0.25);
  if (kind === 'count') return roundToSteps(value, 0.5);
  if (value < 10) return roundToSteps(value, 0.1);
  if (value <= 100) return roundToSteps(value, 1);
  return roundToSteps(value, 5);
}

/** The numeric value of a rounded amount (for tests and comparisons). */
export function roundedValue({ steps, step }: RoundedAmount): number {
  if (step === 0.25) return steps / 4;
  if (step === 0.5) return steps / 2;
  if (step === 0.1) return steps / 10;
  return steps * step;
}

const QUARTERS = ['', '¼', '½', '¾'] as const;

/** Text of a rounded amount: quarters and halves as characters (1¼, 4½), tenths with a comma (2,3), no ",0". */
export function formatRounded({ steps, step }: RoundedAmount): string {
  if (step === 0.25 || step === 0.5) {
    const quarters = step === 0.25 ? steps : steps * 2;
    const whole = Math.floor(quarters / 4);
    const part = QUARTERS[quarters % 4]!;
    return whole === 0 && part !== '' ? part : `${whole}${part}`;
  }
  if (step === 0.1) {
    const whole = Math.floor(steps / 10);
    return steps % 10 === 0 ? String(whole) : `${whole},${steps % 10}`;
  }
  return String(steps * step);
}

/** Scales one amount by servings `to / from` and rounds it for the unit. */
export function scaleAmount(amount: number, unit: string, from: number, to: number): RoundedAmount {
  return roundAmount((amount * to) / from, unitKind(unit));
}

/**
 * The line to show for the chosen servings. With the recipe's own servings,
 * and for lines without an amount, the original line is shown as typed.
 * Both ends of a range are scaled; the ingredient name and amounts in
 * brackets are not changed.
 */
export function scaleIngredientLine(line: IngredientLine, from: number, to: number): string {
  if (!(from > 0 && to > 0)) throw new RangeError(`Servings must be positive: ${from} → ${to}`);
  if (from === to || line.amount === null) return line.original;
  const low = formatRounded(scaleAmount(line.amount, line.unit, from, to));
  const amount = line.amountMax === null ? low : `${low}–${formatRounded(scaleAmount(line.amountMax, line.unit, from, to))}`;
  return [amount, line.unit, line.name].filter((part) => part !== '').join(' ');
}

/** A shown line split for the recipe view's amount column (V6): amount with unit, and the rest. */
export interface IngredientParts {
  /** Amount and unit as shown; '' when the line has no amount. */
  amount: string;
  /** The ingredient and its notes; for a line without an amount, the whole line. */
  text: string;
}

/**
 * The same line as scaleIngredientLine, split in two. The ingredient is the
 * end of the shown line, both of the original as typed (factor 1, A5) and of
 * a scaled line, so the parts joined by a space give the shown line. A stored
 * line whose ingredient is not its end, or only the end of a word (another
 * version wrote it), is shown whole, without an amount column.
 */
export function scaleIngredientParts(line: IngredientLine, from: number, to: number): IngredientParts {
  const shown = scaleIngredientLine(line, from, to);
  const cut = shown.length - line.name.length;
  // The parser and the scaling always leave a space before the ingredient; without one the name is only the end of a word.
  const split = line.amount !== null && shown.endsWith(line.name) && (line.name === '' || /\s/.test(shown.charAt(cut - 1)));
  if (!split) return { amount: '', text: shown };
  return { amount: shown.slice(0, cut).trim(), text: line.name };
}
