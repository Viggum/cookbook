import { describe, expect, it } from 'vitest';
import { listDrawText, startupTimeText } from './startup-time.ts';

describe('startup time (EV-02)', () => {
  it('compares the time with the 2 s limit', () => {
    expect(startupTimeText(1234.5, 200)).toBe('Alle rajan (2 s): reseptit näkyivät 1,23 s:n kuluttua avaamisesta, 200 reseptiä.');
    expect(startupTimeText(2000, 200)).toMatch(/^Yli rajan/);
  });

  it('says when nothing was measured', () => {
    expect(startupTimeText(null, 0)).toMatch(/^Ei mitattu/);
  });
});

describe('drawing of the Reseptit tab (EV-02, decision 0009)', () => {
  it('shows the time and the number of recipes, or that it was not measured', () => {
    expect(listDrawText(352, 200)).toBe('Alle rajan (2 s): Reseptit-välilehden piirto 0,35 s, 200 reseptiä.');
    expect(listDrawText(2000, 200)).toMatch(/^Yli rajan/);
    expect(listDrawText(null, 0)).toMatch(/^Reseptit-välilehteä ei ole vielä avattu/);
  });
});
