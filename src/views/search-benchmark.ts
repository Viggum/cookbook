/**
 * EV-03 measured on the phone (decision 0006): 500 made-up recipes in memory,
 * the list updates a user makes (BENCHMARK_STEPS), each drawn with the same
 * grid card and thumbnail code as the Reseptit tab (its default view, V6)
 * into a box that covers the screen. Nothing is saved, downloaded or sent anywhere.
 */
import { tagChoices } from '../core/list-filter.ts';
import { BENCHMARK_STEPS, sampleRecipes } from '../core/sample-recipes.ts';
import { buildSearchIndex, searchRecipes } from '../core/search.ts';
import type { ImageUrls } from '../state/image-cache.ts';
import { byId } from './dom.ts';
import { createThumbLoader, recipeCard, type Favorites, type ThumbLoader } from './cards.ts';

const RECIPES = 500;
const ROUNDS = 3;
const LIMIT_MS = 100;

/** Resolves after the browser has drawn the next frame. */
const afterNextFrame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)]!;
};

const ms = (value: number): string => `${Math.round(value)} ms`;

/** A 400 × 300 px JPEG drawn on the phone: the size of a real thumbnail (EV-04). */
async function sampleThumbnail(): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 300;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('canvas ei käytettävissä');
  const gradient = context.createLinearGradient(0, 0, 400, 300);
  gradient.addColorStop(0, '#d9822b');
  gradient.addColorStop(1, '#3a6b35');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 400, 300);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('JPEG-kuvaa ei syntynyt'))), 'image/jpeg', 0.8));
}

/**
 * Thumbnails as the real list gets them (decision 0005, point 7): a card near
 * the screen loads its image, and after that the image is in memory and drawn
 * at once. Every path gives the same picture.
 */
function sampleThumbs(url: string): ImageUrls {
  const loaded = new Set<string>();
  return {
    peek: (path) => (loaded.has(path) ? url : undefined),
    load: (path) => {
      loaded.add(path);
      return Promise.resolve(url);
    },
    clear: () => loaded.clear(),
  };
}

/** Three test recipes in ten show a filled heart, so the hearts cost as much as on the real cards; a tap does nothing. */
const SAMPLE_FAVORITES: Favorites = { has: (id) => id.endsWith('0') || id.endsWith('3') || id.endsWith('6'), toggle: () => undefined };

export function setupSearchBenchmark(): void {
  const button = byId<HTMLButtonElement>('benchmark');
  const result = byId('benchmark-result');
  const list = byId<HTMLUListElement>('benchmark-list');

  button.addEventListener('click', () => {
    button.disabled = true;
    result.textContent = 'Mitataan…';
    void run()
      .then((text) => (result.textContent = text))
      .catch((error: unknown) => (result.textContent = `Mittaus epäonnistui: ${error instanceof Error ? error.message : String(error)}`))
      .finally(() => (button.disabled = false));
  });

  async function run(): Promise<string> {
    await afterNextFrame();
    const url = URL.createObjectURL(await sampleThumbnail());
    try {
      return await measure(createThumbLoader(sampleThumbs(url)));
    } finally {
      list.replaceChildren();
      URL.revokeObjectURL(url);
    }
  }

  async function measure(thumbs: ThumbLoader): Promise<string> {
    const recipes = sampleRecipes(RECIPES);
    const indexStart = performance.now();
    const index = buildSearchIndex(recipes);
    const indexMs = performance.now() - indexStart;

    const work: number[] = [];
    const shown: number[] = [];
    for (let round = 0; round < ROUNDS; round += 1) {
      for (const step of BENCHMARK_STEPS) {
        const start = performance.now();
        const results = searchRecipes(index, step);
        tagChoices(recipes, results, step.tags); // the real list computes the tag menu on every update too
        thumbs.reset(); // as the real list does before replacing its cards
        list.replaceChildren(...results.map((recipe) => recipeCard(recipe, thumbs, 'grid', SAMPLE_FAVORITES)));
        void list.offsetHeight; // lay the list out now, as the browser must before drawing it
        work.push(performance.now() - start);
        await afterNextFrame();
        shown.push(performance.now() - start);
      }
    }

    const slowest = Math.max(...shown);
    return [
      `${slowest < LIMIT_MS ? 'Alle rajan' : 'YLI RAJAN'} (${LIMIT_MS} ms): hitain päivitys näkyi ${ms(slowest)} kuluttua.`,
      `Näkyviin: mediaani ${ms(median(shown))}. Haku ja listan rakennus: mediaani ${ms(median(work))}, hitain ${ms(Math.max(...work))}.`,
      `${work.length} päivitystä (${BENCHMARK_STEPS.length} × ${ROUNDS}), ${RECIPES} reseptiä. Hakuindeksin rakennus (kerran latauksen jälkeen): ${ms(indexMs)}.`,
    ].join(' ');
  }
}
