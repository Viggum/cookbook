/** The small DOM helpers of the views. Text is always set as text, never as HTML (TS-05). */

export function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element #${id}`);
  return element as T;
}

/** A new element whose content is plain text (recipe text is user input: never HTML, TS-05). */
export function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

/** An icon from the symbols in index.html (decorative: hidden from screen readers). */
export function icon(name: string): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
}

const dateTime = new Intl.DateTimeFormat('fi-FI', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export function formatTime(iso: string): string {
  const time = Date.parse(iso);
  return Number.isNaN(time) ? '' : dateTime.format(time);
}

/**
 * Asks a question with two answers in the page's dialog; resolves to true for
 * the first. Closing the dialog otherwise (Esc) counts as the second answer.
 */
export function ask(question: string, yes: string, no: string, danger = false): Promise<boolean> {
  const dialog = byId<HTMLDialogElement>('ask');
  const yesButton = byId<HTMLButtonElement>('ask-yes');
  const noButton = byId<HTMLButtonElement>('ask-no');
  byId('ask-text').textContent = question;
  yesButton.textContent = yes;
  yesButton.classList.toggle('danger', danger);
  noButton.textContent = no;
  return new Promise((resolve) => {
    let answer = false;
    yesButton.onclick = () => {
      answer = true;
      dialog.close();
    };
    noButton.onclick = () => dialog.close();
    dialog.addEventListener('close', () => resolve(answer), { once: true });
    dialog.showModal();
  });
}

/** Closes an open question (as its second answer), e.g. when the session ends. */
export function closeQuestion(): void {
  const dialog = byId<HTMLDialogElement>('ask');
  if (dialog.open) dialog.close();
}
