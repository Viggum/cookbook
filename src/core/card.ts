/**
 * Pure helpers of the recipe cards and rows (VR-03, V6): the faint tag line
 * with "+N", the initial of a recipe without a photo, and the servings text.
 */

/** VR-03: the first tags in their stored order, the rest as "+N"; '' when there are none. */
export function cardTagLine(tags: readonly string[], shown = 2): string {
  if (tags.length <= shown) return tags.join(', ');
  return `${tags.slice(0, shown).join(', ')} +${tags.length - shown}`;
}

/** The large letter of a recipe without a photo: its first letter or digit, in upper case. */
export function titleInitial(title: string): string {
  const first = /[\p{L}\p{N}]/u.exec(title)?.[0] ?? Array.from(title.trim())[0] ?? '';
  return first.toLocaleUpperCase('fi-FI');
}

/** "annos" or "annosta" after a number of servings. */
export function servingsWord(servings: number): string {
  return servings === 1 ? 'annos' : 'annosta';
}

export function servingsText(servings: number): string {
  return `${servings} ${servingsWord(servings)}`;
}
