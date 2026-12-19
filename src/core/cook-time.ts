/**
 * The total cooking time (VR-22, decision 0011): typed freely, stored as whole
 * minutes. Pure functions: parseCookTime reads what the user typed,
 * formatCookTime gives the shown text, and the shown text reads back as the
 * same minutes.
 */

/** 7 days (decision 0011); the same limit is in supabase/migrations/004_time_and_category.sql. */
export const COOK_TIME_MAX = 7 * 24 * 60;

const DAY = 24 * 60;

export type CookTimeResult = { ok: true; minutes: number | null } | { ok: false; error: string };

const FORMAT_ERROR = 'Kirjoita aika esimerkiksi 45 min, 1 h 30 min tai 90.';
const RANGE_ERROR = 'Kirjoita yksi aika, ei väliä (esimerkiksi 40 min).';
const LIMIT_ERROR = 'Aika on 1 minuutista 7 vuorokauteen.';

/** Each unit word and its length in minutes; the units of one time go from the largest to the smallest. */
const UNITS: ReadonlyMap<string, number> = new Map([
  ...['vrk', 'vuorokausi', 'vuorokautta', 'pv', 'päivä', 'päivää'].map((word) => [word, DAY] as const),
  ...['h', 't', 'tunti', 'tuntia'].map((word) => [word, 60] as const),
  ...['min', 'm', 'minuutti', 'minuuttia'].map((word) => [word, 1] as const),
]);

/**
 * "45 min", "1 h 30 min", "1 h ja 30 min", "1h30", "1,5 h", "1:30", "2 vrk"
 * and a bare "90" (minutes). A number without a unit is minutes when it is
 * alone or right after the hours. A smaller unit after a larger one is a
 * whole number below the larger one ("1 h 75 min" is refused), and only the
 * last number may have decimals. Empty text is no time (null). A range
 * ("30–40 min", "1 h – 2 h") and a time outside 1 min – 7 days are refused
 * with a message to show.
 */
export function parseCookTime(text: string): CookTimeResult {
  const typed = text.normalize('NFC').trim().toLocaleLowerCase('fi').replace(/,/g, '.').replace(/\s+/g, ' ').replace(/ ja /g, ' ');
  if (typed === '') return { ok: true, minutes: null };
  // A dash between two numbers, also after a unit ("30 min – 40 min", "1h-2h").
  if (/\d\s*(\p{L}+\.?\s*)?[-–—]\s*\d/u.test(typed)) return { ok: false, error: RANGE_ERROR };

  const clock = /^(\d{1,3}):([0-5]\d)$/.exec(typed);
  if (clock) return limited(Number(clock[1]) * 60 + Number(clock[2]));

  const parts = [...typed.matchAll(/(\d+(?:\.\d+)?) ?(\p{L}+)?\.? ?/gu)];
  if (parts.length === 0 || parts.map((part) => part[0]).join('').trim() !== typed) return { ok: false, error: FORMAT_ERROR };

  let total = 0;
  let previous = Infinity; // the length of the unit before: each unit is smaller than the one before it
  for (const [index, part] of parts.entries()) {
    const value = Number(part[1]);
    const word = part[2];
    let unit: number | undefined;
    if (word !== undefined) unit = UNITS.get(word);
    else if (parts.length === 1 || (index === parts.length - 1 && previous === 60)) unit = 1;
    // Decimals only in the larger units ("1,5 h"): "1,5 min" or a bare "1,5" is more likely a typo.
    if (unit === undefined || unit >= previous || (unit === 1 && !Number.isInteger(value))) return { ok: false, error: FORMAT_ERROR };
    // "1 h 75 min" or "1,5 h 30" is more likely a typo than 2 h 15 min or 2 h.
    if (index < parts.length - 1 && !Number.isInteger(value)) return { ok: false, error: FORMAT_ERROR };
    if (previous !== Infinity && value * unit >= previous) return { ok: false, error: FORMAT_ERROR };
    total += value * unit;
    previous = unit;
  }
  return limited(Math.round(total));
}

function limited(minutes: number): CookTimeResult {
  return minutes >= 1 && minutes <= COOK_TIME_MAX ? { ok: true, minutes } : { ok: false, error: LIMIT_ERROR };
}

/** "45 min", "1 h", "1 h 30 min", "25 h" or "2 vrk" (whole days only). */
export function formatCookTime(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  if (minutes % DAY === 0) return `${minutes / DAY} vrk`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** A stored value the database accepts: whole minutes within the limits. */
export function isCookTime(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= COOK_TIME_MAX;
}
