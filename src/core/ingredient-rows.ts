/**
 * The ingredient rows of the edit form (V7, decision 0008 item 9): one text
 * field per line. The form still keeps the ingredients as one text (the draft
 * and the parser read it line by line, A5), so these pure functions convert
 * between the text and the rows, split a pasted text into rows, and give the
 * small mark at the right end of a row: how its amount was read (VR-09).
 */
import { formatIngredientLine, headingOf, parseIngredientLine } from './ingredients.ts';

const LINE_BREAK = /\r\n|\r|\n/;

/** The rows of a stored ingredients text: one per non-empty line. */
export function rowsFromText(text: string): string[] {
  return text.split(LINE_BREAK).filter((line) => line.trim() !== '');
}

/** The ingredients text of the rows: trimmed, empty rows left out (the parser skips them anyway, A5). */
export function textFromRows(rows: readonly string[]): string {
  return rows
    .map((row) => row.trim())
    .filter((row) => row !== '')
    .join('\n');
}

/** The rows that replace one row after a paste, and where the caret goes. */
export interface PastedRows {
  rows: string[];
  /** Index in `rows` of the row that ends where the pasted text ended. */
  caretRow: number;
  /** Caret position in that row. */
  caret: number;
}

/**
 * A paste into a row: the pasted text replaces the selection (start–end), and
 * every line of the result becomes its own row. Empty lines are dropped,
 * except the row with the caret, so the caret always has a place. Returns
 * null when the pasted text has no line break: the field pastes it itself.
 */
export function pasteIntoRow(value: string, start: number, end: number, pasted: string): PastedRows | null {
  if (!LINE_BREAK.test(pasted)) return null;
  const before = (value.slice(0, start) + pasted).split(LINE_BREAK);
  const caretLine = before.pop()!;
  const rows = before.filter((line) => line.trim() !== '');
  const caretRow = rows.length;
  rows.push(caretLine + value.slice(end));
  return { rows, caretRow, caret: caretLine.length };
}

/** The mark at the right end of a row. */
export type RowMark = { kind: 'heading' } | { kind: 'amount'; text: string } | { kind: 'none' };

/**
 * How the row is read (A5): a group heading, an amount with its unit in the
 * canonical form that scales ("1 1/2 dl sokeria" → "1½ dl"), or nothing, when
 * the line has no amount and does not scale.
 */
export function rowMark(row: string): RowMark {
  if (row.trim() === '') return { kind: 'none' };
  if (headingOf(row) !== null) return { kind: 'heading' };
  const line = parseIngredientLine(row);
  if (line.amount === null) return { kind: 'none' };
  return { kind: 'amount', text: formatIngredientLine({ ...line, name: '' }) };
}
