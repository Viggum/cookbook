/**
 * Made-up recipes for measuring search speed (EV-03: 500 recipes). They live
 * in memory only and are never saved; their image paths point to no file. The same count always gives the same
 * recipes, so measurements can be compared.
 */
import { CATEGORIES } from './categories.ts';
import { parseIngredients } from './ingredients.ts';
import type { Recipe } from './recipe.ts';
import type { SearchOptions } from './search.ts';

/**
 * EV-03: the list updates measured, as a user would make them: typing
 * "kana peru" letter by letter, selecting tags, changing the order and
 * Tyhjennä, which draws the whole list again (the heaviest update).
 */
export const BENCHMARK_STEPS: readonly SearchOptions[] = [
  ...[...'kana peru'].map((_, i, letters) => ({ query: letters.slice(0, i + 1).join(''), tags: [], order: 'newest' as const })),
  { query: '', tags: ['arki'], order: 'newest' },
  { query: '', tags: ['arki', 'kana'], order: 'newest' },
  { query: '', tags: ['arki'], order: 'alphabetical' },
  { query: '', tags: [], order: 'alphabetical' },
  { query: '', tags: [], order: 'newest', category: 'paaruoat' },
  { query: '', tags: [], order: 'newest' },
];

const MAINS = ['kana', 'lohi', 'jauheliha', 'peruna', 'pasta', 'riisi', 'tofu', 'kikherne', 'porkkana', 'sieni', 'kurpitsa', 'linssi', 'nauta', 'possu', 'kantarelli', 'pinaatti'];
const DISHES = ['keitto', 'laatikko', 'pata', 'salaatti', 'curry', 'vuoka', 'pihvit', 'pyörykät', 'piirakka', 'risotto', 'wokki', 'kastike'];
const ADJECTIVES = ['Mummon', 'Arjen', 'Nopea', 'Kermainen', 'Tulinen', 'Paahdettu', 'Kesäinen', 'Täyteläinen', 'Helppo', 'Sunnuntain'];
const INGREDIENTS = [
  '2 dl kermaa', '500 g jauhelihaa', '1 sipuli', '2 valkosipulinkynttä', '1 tl suolaa', '½ tl mustapippuria', '3 dl maitoa',
  '400 g kanan rintafileetä', '1 rkl öljyä', '2 porkkanaa', '1 prk tomaattimurskaa', '200 g pastaa', '1 dl juustoraastetta',
  '4 perunaa', '1 l vettä', '1 kasvisliemikuutio', '2 rkl voita', '1 tl curryjauhetta', '100 g pekonia', '1 ruukku persiljaa',
  '300 g lohta', '1 sitruuna', '2 kananmunaa', '1½ dl vehnäjauhoja', '1 tl sokeria', '200 g herkkusieniä', 'suolaa ja pippuria',
];
const STEPS = [
  'Kuori ja pilko sipuli sekä valkosipuli. Kuullota niitä öljyssä kattilassa keskilämmöllä muutaman minuutin ajan.',
  'Lisää liha tai kasvikset ja ruskista kunnes pinta saa väriä. Mausta suolalla ja pippurilla.',
  'Kaada joukkoon neste ja anna kiehua hiljalleen kannen alla noin 20 minuuttia, kunnes kaikki on kypsää.',
  'Lisää kerma ja juusto, sekoita tasaiseksi ja tarkista maku. Lisää tarvittaessa suolaa.',
  'Kuumenna uuni 200 asteeseen. Levitä seos voideltuun vuokaan ja paista uunin keskitasolla 30–40 minuuttia.',
  'Keitä pasta tai riisi pakkauksen ohjeen mukaan. Valuta ja yhdistä kastikkeeseen.',
  'Pilko tuoreet yrtit ja ripottele ne annoksen päälle juuri ennen tarjoilua.',
  'Anna levätä viisi minuuttia ennen leikkaamista, niin mehut tasaantuvat.',
];
const TAGS = ['arki', 'kana', 'kala', 'kasvis', 'vegaani', 'juhla', 'nopea', 'uuniruoka', 'keitto', 'pasta', 'grilli', 'jälkiruoka', 'leivonta', 'salaatti', 'tulinen', 'lapsiperhe', 'pakaste', 'eväs', 'aamiainen', 'sesonki', 'italia', 'aasia', 'meksiko', 'perinne', 'gluteeniton'];
const SOURCES = [null, null, 'Mummon vihko', 'Kotikokki, s. 42', 'https://example.com/resepti'];
const TIMES = [null, 15, 30, 45, 60, 90, 150];
const CATEGORY_IDS = [null, ...CATEGORIES.map((category) => category.id)];

/** A small deterministic random generator (mulberry32). */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sampleRecipes(count: number): Recipe[] {
  const next = random(2026);
  const pick = <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)]!;
  /** min–max different items in random order. */
  const some = <T>(items: readonly T[], min: number, max: number): T[] => {
    const pool = [...items];
    const wanted = min + Math.floor(next() * (max - min + 1));
    return Array.from({ length: wanted }, () => pool.splice(Math.floor(next() * pool.length), 1)[0]!);
  };
  const start = Date.UTC(2026, 0, 1);

  return Array.from({ length: count }, (_, i) => {
    const created = new Date(start + i * 3_600_000).toISOString();
    const lines = some(INGREDIENTS, 6, 14);
    const ingredients = next() < 0.3 ? ['Kastike:', ...lines.slice(0, 4), 'Täyte:', ...lines.slice(4)] : lines;
    return {
      id: `sample-${String(i).padStart(4, '0')}`,
      title: `${pick(ADJECTIVES)} ${pick(MAINS)}${pick(DISHES)}`,
      servings: 4,
      ingredients: parseIngredients(ingredients.join('\n')),
      instructions: some(STEPS, 3, 7).join('\n\n'),
      tags: some(TAGS, 1, 4),
      source: pick(SOURCES),
      // Every card goes through the thumbnail code; the measurement serves one made-up image for all paths.
      image: { imagePath: `sample-${i}/image.jpg`, thumbPath: `sample-${i}/image_thumb.jpg` },
      createdBy: '',
      createdAt: created,
      updatedBy: '',
      updatedAt: created,
      totalMinutes: pick(TIMES),
      category: pick(CATEGORY_IDS),
    };
  });
}
