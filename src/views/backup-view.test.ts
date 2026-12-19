import { describe, expect, it } from 'vitest';
import { restoreResultText } from './backup-view.ts';

describe('restore result (VR-18)', () => {
  it('reports a complete restore', () => {
    expect(restoreResultText({ restored: 3, withoutImage: 0, favorites: 0, favoritesFailed: 0, error: null }, 3)).toBe('Palautettiin 3 reseptiä.');
    expect(restoreResultText({ restored: 1, withoutImage: 1, favorites: 0, favoritesFailed: 0, error: null }, 1)).toBe(
      'Palautettiin 1 resepti. 1 resepti palautettiin ilman kuvaa, koska kuva puuttui tiedostosta.',
    );
  });

  it('tells how to continue an interrupted restore', () => {
    expect(restoreResultText({ restored: 2, withoutImage: 0, favorites: 0, favoritesFailed: 0, error: 'Palvelu ei vastaa.' }, 5)).toBe(
      'Palautettiin 2/5 reseptiä. Palautus keskeytyi: Palvelu ei vastaa. Palauta sama tiedosto uudelleen; jo palautetut ohitetaan.',
    );
  });

  it('tells about the favourites given back, those that failed, and those of another user', () => {
    const result = { restored: 2, withoutImage: 0, favorites: 1, favoritesFailed: 1, error: null };
    expect(restoreResultText(result, 2)).toBe(
      'Palautettiin 2 reseptiä. Suosikkeihisi palautettiin 1 resepti. 1 suosikki jäi palauttamatta; merkitse se uudelleen sydämellä.',
    );
    expect(restoreResultText({ ...result, favorites: 0, favoritesFailed: 0 }, 2, true)).toBe(
      'Palautettiin 2 reseptiä. Tiedoston suosikit ovat sen tehneen käyttäjän, joten niitä ei palautettu sinulle.',
    );
  });
});
