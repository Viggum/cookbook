import { describe, expect, it } from 'vitest';
import { startupTimeText } from './startup-time.ts';

describe('startup time (EV-02)', () => {
  it('compares the time with the 2 s limit', () => {
    expect(startupTimeText(1234.5, 200)).toBe('Alle rajan (2 s): lista näkyi 1,23 s:n kuluttua avaamisesta, 200 reseptiä.');
    expect(startupTimeText(2000, 200)).toMatch(/^Yli rajan/);
  });

  it('says when nothing was measured', () => {
    expect(startupTimeText(null, 0)).toMatch(/^Ei mitattu/);
  });
});
