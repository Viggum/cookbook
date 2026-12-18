/** The small DOM helpers of the views. Text is always set as text, never as HTML (TS-05). */

export function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element #${id}`);
  return element as T;
}
