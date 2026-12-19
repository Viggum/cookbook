import { describe, expect, it } from 'vitest';
import sql from '../../supabase/migrations/004_time_and_category.sql?raw';
import { CATEGORIES, categoryName, isCategory } from './categories.ts';

describe('categories (VR-23)', () => {
  it('are the eight of VR-23, in its order', () => {
    expect(CATEGORIES.map((category) => category.name)).toEqual([
      'Aamupala',
      'Keitot',
      'Pääruoat',
      'Salaatit',
      'Lisukkeet',
      'Leivonta',
      'Jälkiruoat',
      'Juomat',
    ]);
  });

  it('have exactly the ids the database accepts (SQL 004 check constraint)', () => {
    const check = /category in \(([^)]*)\)/.exec(sql)?.[1] ?? '';
    const ids = [...check.matchAll(/'([^']+)'/g)].map((match) => match[1]);
    expect(ids).toEqual(CATEGORIES.map((category) => category.id));
  });

  it('names a known id and nothing else', () => {
    expect(categoryName('paaruoat')).toBe('Pääruoat');
    expect(categoryName(null)).toBeNull();
    expect(categoryName('tuntematon')).toBeNull();
    expect(isCategory('keitot')).toBe(true);
    expect([null, undefined, '', 'Keitot', 'tuntematon', 1].some(isCategory)).toBe(false);
  });
});
