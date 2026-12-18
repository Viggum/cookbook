/**
 * Ingredient lines (A5): parsing the text the user types, one line at a time,
 * into amount, unit and ingredient. Pure functions, no DOM or Supabase.
 *
 * Every non-empty line is kept, headings included, with the original text as
 * typed (trimmed), so a wrong parse never loses information: the line can
 * still be shown and corrected, and the text area can be rebuilt from the
 * originals.
 */
import { findUnit } from './units.ts';

export interface IngredientLine {
  /** The line as typed, trimmed. */
  original: string;
  /** A group heading line ("Taikina:"); it has no amount, unit or name (A5 rule 1). */
  heading: boolean;
  /** The heading this line belongs to (for a heading: itself), without its colon; '' when none. */
  group: string;
  /** null when the line has no recognisable amount; such a line is never scaled (A5 rule 5). */
  amount: number | null;
  /** Upper end of a range such as 2–3; null otherwise. */
  amountMax: number | null;
  /** A unit from units.json in its listed form, or ''. */
  unit: string;
  /** The rest of the line, including notes and amounts in brackets (A5 rule 4). */
  name: string;
}

const FRACTION_CHARS: Record<string, number> = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3 };
const CHARS = '½¼¾⅓⅔';

// One amount: mixed number (1 1/2), whole + fraction character (1½, 1 ½), fraction (1/2),
// fraction character (½) or a whole or decimal number with a comma or a point (A5 rule 2).
const AMOUNT = `(?:\\d+\\s+\\d+\\/\\d+|\\d+\\s*[${CHARS}]|\\d+\\/\\d+|[${CHARS}]|\\d+(?:[.,]\\d+)?)`;
// Amount or range at the start, then what follows it directly (spaces, and a possible word,
// which may end with a point or a comma: "1 rkl. sokeria", "1 tl, kardemummaa").
// The range dash may also be an em dash, which iOS makes of "--".
const LEADING = new RegExp(`^(${AMOUNT})(?:\\s*[-–—]\\s*(${AMOUNT}))?(\\s*)(?:([\\p{L}]+)([.,]?)(?=\\s|$))?`, 'u');
// Without a unit, a name starting with a digit or a fraction would read as part of the amount
// when the line is shown again ("1/1 ½" → "1 ½" = 1½; "10 000 g" scaled → "7½ 000 g").
const AMBIGUOUS_NAME = new RegExp(`^(?:[${CHARS}]|\\d)`, 'u');

/**
 * The value of one amount, or null if it is not a valid number (e.g. 1/0).
 * Digit strings too long to be an amount (e.g. a product code) are not amounts:
 * from 1e15 up a number no longer survives formatting and parsing unchanged.
 */
export function parseAmount(text: string): number | null {
  const value = amountValue(text.trim());
  return value !== null && value < 1e15 ? value : null;
}

function amountValue(compact: string): number | null {
  let match = /^(\d+)\s+(\d+)\/(\d+)$/.exec(compact);
  if (match) return fraction(Number(match[2]), Number(match[3]), Number(match[1]));
  match = new RegExp(`^(\\d+)\\s*([${CHARS}])$`, 'u').exec(compact);
  if (match) return Number(match[1]) + FRACTION_CHARS[match[2]!]!;
  match = /^(\d+)\/(\d+)$/.exec(compact);
  if (match) return fraction(Number(match[1]), Number(match[2]), 0);
  if (compact in FRACTION_CHARS) return FRACTION_CHARS[compact]!;
  if (/^\d+(?:[.,]\d+)?$/.test(compact)) return Number(compact.replace(',', '.'));
  return null;
}

function fraction(numerator: number, denominator: number, whole: number): number | null {
  return denominator === 0 ? null : whole + numerator / denominator;
}

/** Parses one ingredient line (not a heading). */
export function parseIngredientLine(text: string, group = ''): IngredientLine {
  const original = text.trim();
  const noAmount: IngredientLine = { original, heading: false, group, amount: null, amountMax: null, unit: '', name: original };

  const match = LEADING.exec(original);
  if (!match) return noAmount;
  const [whole, amountText, maxText, spaces, word, punctuation] = match;
  const amount = parseAmount(amountText!);
  const amountMax = maxText === undefined ? null : parseAmount(maxText);
  if (amount === null || (maxText !== undefined && amountMax === null)) return noAmount;

  const rest = original.slice(whole.length);
  const unit = word === undefined ? null : findUnit(word);
  if (unit !== null) {
    return { original, heading: false, group, amount, amountMax, unit, name: rest.trim() };
  }
  // A word glued to the number that is not a unit ("3kananmunaa", "2x"): not an amount.
  if (word !== undefined && spaces === '') return noAmount;
  const name = (word === undefined ? rest : `${word}${punctuation ?? ''}${rest}`).trim();
  if (word === undefined && spaces === '' && rest !== '') return noAmount; // e.g. "2(…" or "1,"
  if (AMBIGUOUS_NAME.test(name)) return noAmount; // ambiguous: shown as typed, never scaled
  return { original, heading: false, group, amount, amountMax, unit: '', name };
}

/** A line ending with a colon is a group heading (A5 rule 1); returns the heading without the colon, or null. */
export function headingOf(text: string): string | null {
  const trimmed = text.trim();
  return trimmed.endsWith(':') ? trimmed.slice(0, -1).trim() : null;
}

/**
 * Parses the ingredients text area. A heading is kept as its own line and sets
 * the group of the lines after it; empty lines are skipped.
 */
export function parseIngredients(text: string): IngredientLine[] {
  const lines: IngredientLine[] = [];
  let group = '';
  for (const raw of text.split(/\r?\n/)) {
    if (raw.trim() === '') continue;
    const heading = headingOf(raw);
    if (heading === null) {
      lines.push(parseIngredientLine(raw, group));
      continue;
    }
    group = heading;
    lines.push({ original: raw.trim(), heading: true, group, amount: null, amountMax: null, unit: '', name: '' });
  }
  return lines;
}

/**
 * Formats an amount in the canonical form that parseAmount reads back to the
 * same number: whole numbers, ¼ ½ ¾ ⅓ ⅔ as characters (1½), other values as
 * decimals with a comma (A5: "Desimaalierotin on pilkku").
 */
export function formatAmount(value: number): string {
  const whole = Math.floor(value);
  const part = value - whole;
  if (part === 0) return String(whole);
  for (const [char, fractionValue] of Object.entries(FRACTION_CHARS)) {
    if (whole + fractionValue === value) return whole === 0 ? char : `${whole}${char}`;
  }
  return String(value).replace('.', ',');
}

/** The line rebuilt from its parsed parts (canonical form). */
export function formatIngredientLine(line: IngredientLine): string {
  if (line.heading) return line.original;
  if (line.amount === null) return line.name;
  const amount = line.amountMax === null ? formatAmount(line.amount) : `${formatAmount(line.amount)}–${formatAmount(line.amountMax)}`;
  return [amount, line.unit, line.name].filter((part) => part !== '').join(' ');
}
