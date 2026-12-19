import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import sql from '../../supabase/migrations/004_time_and_category.sql?raw';
import { COOK_TIME_MAX, formatCookTime, isCookTime, parseCookTime } from './cook-time.ts';

const minutes = (text: string): number | null => {
  const result = parseCookTime(text);
  if (!result.ok) throw new Error(`"${text}" refused: ${result.error}`);
  return result.minutes;
};

describe('parseCookTime (VR-22)', () => {
  it.each([
    ['45 min', 45],
    ['90', 90],
    ['1 h 30 min', 90],
    ['1 h ja 30 min', 90],
    ['1h30', 90],
    ['1h 30m', 90],
    ['1 h 30', 90],
    ['1,5 h', 90],
    ['1.5h', 90],
    ['1:30', 90],
    ['0:45', 45],
    ['2 h', 120],
    ['2 tuntia', 120],
    ['1 tunti 15 minuuttia', 75],
    ['3 t', 180],
    ['45 MIN', 45],
    ['  45   min.  ', 45],
    ['2 vrk', 2880],
    ['1 vrk 6 h', 1800],
    ['1 vrk 23 h 59 min', 2879],
    ['1 h 59 min', 119],
    ['7 vrk', COOK_TIME_MAX],
    ['1 päivä', 1440],
    ['1 min', 1],
  ])('%s → %i min', (text, expected) => {
    expect(minutes(text)).toBe(expected);
  });

  it('reads empty text as no time', () => {
    expect(minutes('')).toBeNull();
    expect(minutes('   ')).toBeNull();
  });

  it.each([
    ['30–40 min', 'väliä'],
    ['30-40', 'väliä'],
    ['1-2 h', 'väliä'],
    ['30 min – 40 min', 'väliä'],
    ['30 min-40 min', 'väliä'],
    ['1h-2h', 'väliä'],
    ['1 h 75 min', 'esimerkiksi'],
    ['1 h 60', 'esimerkiksi'],
    ['1 vrk 24 h', 'esimerkiksi'],
    ['1,5 h 30', 'esimerkiksi'],
    ['0', '7 vuorokauteen'],
    ['0 min', '7 vuorokauteen'],
    ['8 vrk', '7 vuorokauteen'],
    ['10081', '7 vuorokauteen'],
    ['puoli tuntia', 'esimerkiksi'],
    ['noin 45 min', 'esimerkiksi'],
    ['45 sekuntia', 'esimerkiksi'],
    ['30 min 1 h', 'esimerkiksi'],
    ['1 h 2 h', 'esimerkiksi'],
    ['30 1 h', 'esimerkiksi'],
    ['1 vrk 6', 'esimerkiksi'],
    ['1,5', 'esimerkiksi'],
    ['1,5 min', 'esimerkiksi'],
    ['1:75', 'esimerkiksi'],
    ['h', 'esimerkiksi'],
  ])('refuses %s with a message', (text, words) => {
    const result = parseCookTime(text);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain(words);
  });

  it('gives only whole minutes within the limits, or refuses (property)', () => {
    fc.assert(
      fc.property(fc.string(), (text) => {
        const result = parseCookTime(text);
        if (result.ok && result.minutes !== null) expect(isCookTime(result.minutes)).toBe(true);
      }),
    );
  });

  it('reads typed numbers and units, however spaced (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 1, max: 59 }), fc.constantFrom('', ' ', '  '), (hours, mins, space) => {
        const text = hours === 0 ? `${mins}${space}min` : `${hours}${space}h ${mins}${space}min`;
        expect(minutes(text)).toBe(hours * 60 + mins);
      }),
    );
  });
});

describe('formatCookTime (VR-22)', () => {
  it.each([
    [1, '1 min'],
    [45, '45 min'],
    [60, '1 h'],
    [90, '1 h 30 min'],
    [210, '3 h 30 min'],
    [1440, '1 vrk'],
    [1500, '25 h'],
    [2880, '2 vrk'],
    [COOK_TIME_MAX, '7 vrk'],
  ])('%i min → %s', (value, text) => {
    expect(formatCookTime(value)).toBe(text);
  });

  it('the shown text reads back as the same minutes, so the form round-trips (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: COOK_TIME_MAX }), (value) => {
        expect(minutes(formatCookTime(value))).toBe(value);
      }),
    );
  });
});

describe('the limits', () => {
  it('are the ones the database accepts (SQL 004 check constraint)', () => {
    expect(/total_minutes between (\d+) and (\d+)/.exec(sql)?.slice(1).map(Number)).toEqual([1, COOK_TIME_MAX]);
    expect(COOK_TIME_MAX).toBe(7 * 24 * 60); // decision 0011
  });
});

describe('isCookTime', () => {
  it('accepts whole minutes from 1 min to 7 days only', () => {
    expect([1, 45, COOK_TIME_MAX].every(isCookTime)).toBe(true);
    expect([0, -5, 1.5, COOK_TIME_MAX + 1, '45', null, undefined, Number.NaN].some(isCookTime)).toBe(false);
  });
});
