/**
 * The ingredient rows of the edit form (V7, VR-09, VR-10, decision 0008 item
 * 9): one text field per line, so a row stays one line high. An empty row is
 * always last, so a new line appears by itself. Enter splits the row at the
 * caret, Backspace at the start of a row joins it to the row above, and a
 * paste of several lines becomes several rows. The mark at the right end of
 * a row shows the amount as read; a row without one does not scale.
 *
 * The form keeps the ingredients as one text (src/core/ingredient-rows.ts).
 */
import { pasteIntoRow, rowMark, rowsFromText, textFromRows } from '../core/ingredient-rows.ts';
import { byId, element, icon } from './dom.ts';

const container = () => byId<HTMLDivElement>('edit-ingredient-rows');

let onChange: () => void = () => undefined;
/** Ids that tie each row's mark to its field (VoiceOver reads it as the field's description). */
let markIds = 0;

function rows(): HTMLDivElement[] {
  return [...container().querySelectorAll<HTMLDivElement>(':scope > .ing-row')];
}

const inputOf = (row: Element): HTMLInputElement => row.querySelector('input')!;

function createRow(value: string): HTMLDivElement {
  const row = element('div', '', 'ing-row');
  const input = element('input');
  input.type = 'text';
  input.value = value;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('autocorrect', 'off'); // iOS must not "correct" units such as dl, tl or rkl
  input.enterKeyHint = 'next';
  const mark = element('span', '', 'parsed');
  mark.id = `ing-mark-${++markIds}`;
  input.setAttribute('aria-describedby', mark.id);
  const remove = element('button', '', 'remove');
  remove.type = 'button';
  remove.append(icon('x'));
  row.append(input, mark, remove);
  updateRow(row);
  return row;
}

/** The mark and the heading look of one row (A5 rule 1). */
function updateRow(row: HTMLDivElement): void {
  const mark = rowMark(inputOf(row).value);
  const span = row.querySelector<HTMLSpanElement>('.parsed')!;
  // A hidden heading mark is still read as the field's description.
  span.textContent = mark.kind === 'amount' ? mark.text : mark.kind === 'heading' ? 'väliotsikko' : '';
  span.hidden = mark.kind !== 'amount';
  row.classList.toggle('heading', mark.kind === 'heading');
}

/**
 * One empty row is always last (more empty rows at the end are removed, except
 * the one being typed in); labels and remove buttons follow the order.
 */
function tidy(): void {
  const isEmpty = (row: Element) => inputOf(row).value.trim() === '';
  let all = rows();
  while (all.length >= 2 && isEmpty(all.at(-1)!) && isEmpty(all.at(-2)!)) {
    const extra = all.at(-1)!.contains(document.activeElement) ? all.at(-2)! : all.at(-1)!;
    extra.remove();
    all = rows();
  }
  const last = all.at(-1);
  if (!last || inputOf(last).value.trim() !== '') container().append(createRow(''));
  const now = rows();
  now.forEach((row, index) => {
    const input = inputOf(row);
    input.setAttribute('aria-label', `Ainesrivi ${index + 1}`);
    input.placeholder = now.length === 1 ? 'esim. 2 dl maitoa' : index === now.length - 1 ? 'Uusi rivi' : '';
    const remove = row.querySelector<HTMLButtonElement>('.remove')!;
    remove.setAttribute('aria-label', `Poista rivi ${index + 1}`);
    // The empty last row has nothing to remove.
    remove.hidden = index === now.length - 1 && input.value.trim() === '';
  });
}

function focusAt(row: Element, position: number): void {
  const input = inputOf(row);
  input.focus();
  input.setSelectionRange(position, position);
}

/** Rows were added, removed or joined: the form's own input event did not see it. */
function structureChanged(): void {
  tidy();
  onChange();
}

function onKeydown(event: KeyboardEvent): void {
  const input = event.target;
  // keyCode 229: Safari may send the key that ends a composition without isComposing.
  if (!(input instanceof HTMLInputElement) || event.isComposing || event.keyCode === 229) return;
  const row = input.closest<HTMLDivElement>('.ing-row')!;
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? start;

  if (event.key === 'Enter') {
    event.preventDefault(); // never submits the form (decision 0004 item 4)
    const before = input.value.slice(0, start);
    const after = input.value.slice(end);
    const next = row.nextElementSibling;
    // At the end of a row (nothing selected), an empty row below is used instead of adding another.
    if (start === end && after === '' && (before.trim() === '' || (next && inputOf(next).value.trim() === ''))) {
      if (next) focusAt(next, 0);
      return;
    }
    input.value = before;
    updateRow(row);
    const added = createRow(after);
    row.after(added);
    focusAt(added, 0);
    structureChanged();
    return;
  }

  if (event.key === 'Backspace' && start === 0 && end === 0) {
    const previous = row.previousElementSibling;
    if (!previous) return;
    event.preventDefault();
    const above = inputOf(previous);
    const joinAt = above.value.length;
    above.value += input.value;
    row.remove();
    updateRow(previous as HTMLDivElement);
    focusAt(previous, joinAt);
    structureChanged();
  }
}

function onPaste(event: ClipboardEvent): void {
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) return;
  const pasted = event.clipboardData?.getData('text/plain') ?? '';
  const start = input.selectionStart ?? input.value.length;
  const result = pasteIntoRow(input.value, start, input.selectionEnd ?? start, pasted);
  if (result === null) return; // one line: the field pastes it itself
  event.preventDefault();
  const row = input.closest<HTMLDivElement>('.ing-row')!;
  const [first, ...rest] = result.rows;
  input.value = first!;
  updateRow(row);
  const added = rest.map(createRow);
  row.after(...added);
  focusAt([row, ...added][result.caretRow]!, result.caret);
  structureChanged();
}

/** Once: the rows report structural changes through `changed`; typing reaches the form's input event. */
export function wireIngredientRows(changed: () => void): void {
  onChange = changed;
  const box = container();
  box.addEventListener('input', (event) => {
    const row = (event.target as Element).closest<HTMLDivElement>('.ing-row');
    if (row) updateRow(row);
    tidy(); // runs before the form's listener, which saves the draft
  });
  box.addEventListener('keydown', onKeydown);
  box.addEventListener('paste', onPaste);
  box.addEventListener('click', (event) => {
    const remove = (event.target as Element).closest('.remove');
    if (!remove) return;
    remove.closest('.ing-row')!.remove();
    structureChanged();
  });
}

/** Shows the ingredients text of a form as rows. */
export function setIngredientRows(text: string): void {
  container().replaceChildren(...rowsFromText(text).map(createRow));
  tidy();
}

/** The ingredients text of the rows (empty rows left out). */
export function ingredientRowsText(): string {
  return textFromRows(rows().map((row) => inputOf(row).value));
}
