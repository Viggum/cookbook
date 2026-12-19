import { describe, expect, it } from 'vitest';
import { restoreResultText } from './backup-view.ts';

describe('restore result (VR-18)', () => {
  it('reports a complete restore', () => {
    expect(restoreResultText({ restored: 3, withoutImage: 0, error: null }, 3)).toBe('Palautettiin 3 reseptiä.');
    expect(restoreResultText({ restored: 1, withoutImage: 1, error: null }, 1)).toBe(
      'Palautettiin 1 resepti. 1 resepti palautettiin ilman kuvaa, koska kuva puuttui tiedostosta.',
    );
  });

  it('tells how to continue an interrupted restore', () => {
    expect(restoreResultText({ restored: 2, withoutImage: 0, error: 'Palvelu ei vastaa.' }, 5)).toBe(
      'Palautettiin 2/5 reseptiä. Palautus keskeytyi: Palvelu ei vastaa. Palauta sama tiedosto uudelleen; jo palautetut ohitetaan.',
    );
  });
});
