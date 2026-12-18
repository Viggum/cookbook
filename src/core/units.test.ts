import { expect, it } from 'vitest';
import units from './units.json' with { type: 'json' };
import { findUnit, unitKind } from './units.ts';

it('lists exactly the units of A5 rule 3, each once, in lower case', () => {
  const all = [...units.spoon, ...units.count, ...units.metric];
  expect(new Set(all).size).toBe(all.length);
  for (const unit of all) expect(unit).toBe(unit.toLocaleLowerCase('fi'));
  expect([...all].sort()).toEqual(['g', 'kg', 'ml', 'cl', 'dl', 'l', 'tl', 'rkl', 'mm', 'kpl', 'prk', 'pss', 'pkt', 'rs', 'tlk', 'ripaus'].sort());
});

it('gives each unit the rounding type of the A5 scaling table', () => {
  expect(['tl', 'rkl', 'mm', 'dl', 'ripaus'].map(unitKind)).toEqual(Array(5).fill('spoon'));
  expect(['kpl', 'prk', 'pss', 'pkt', 'rs', 'tlk', ''].map(unitKind)).toEqual(Array(7).fill('count'));
  expect(['g', 'kg', 'ml', 'cl', 'l'].map(unitKind)).toEqual(Array(5).fill('metric'));
});

it('ignores case', () => {
  expect(findUnit('RKL')).toBe('rkl');
  expect(findUnit('maitoa')).toBeNull();
});
