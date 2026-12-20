/**
 * The recipes in memory (B2: all recipe texts are loaded when the app opens),
 * the members' display names, the signed-in user's favourites (VR-24) and the
 * state of the last load (VR-04, VR-19).
 */
import { MESSAGES } from '../backend/errors.ts';
import type { FavoriteApi } from '../backend/favorites.ts';
import type { RecipeApi } from '../backend/recipes.ts';
import type { Recipe } from '../core/recipe.ts';

export interface StoreState {
  /** 'loading' before the first successful load. */
  status: 'loading' | 'ready';
  /** A refresh is running (the list stays visible meanwhile). */
  refreshing: boolean;
  /** Message of the last failed load, null when it succeeded (VR-19: never an empty list instead). */
  error: string | null;
  recipes: ReadonlyMap<string, Recipe>;
  names: ReadonlyMap<string, string>;
  /** The ids of the signed-in user's favourite recipes, as shown: a tap shows at once (decision 0012). */
  favorites: ReadonlySet<string>;
}

export interface Store {
  state(): StoreState;
  subscribe(listener: () => void): void;
  /** Loads everything again; concurrent calls share one request. */
  refresh(): Promise<void>;
  put(recipe: Recipe): void;
  /** Several changed recipes at once (VR-17: a removed tag), with one redraw. */
  putAll(recipes: readonly Recipe[]): void;
  delete(id: string): void;
  /**
   * Marks or unmarks a recipe at once and stores the change. Taps made while
   * it is being stored are stored after it, so the last tap wins. Resolves
   * when the database has the shown state; if storing fails, the heart returns
   * to what the database has and the promise rejects with the error.
   */
  toggleFavorite(id: string): Promise<void>;
  clear(): void;
}

const EMPTY: StoreState = { status: 'loading', refreshing: false, error: null, recipes: new Map(), names: new Map(), favorites: new Set() };

export function createStore(api: RecipeApi, favoriteApi: FavoriteApi): Store {
  let state: StoreState = EMPTY;
  const listeners: (() => void)[] = [];
  let running: Promise<void> | null = null;
  /** Bumped by clear(): an answer to a request made before it is dropped. */
  let generation = 0;
  /** The favourites as the database has them, as far as known. */
  let stored = new Set<string>();
  /** The user's last choice for a recipe while it is being stored. */
  const wanted = new Map<string, boolean>();
  /** The storing of each recipe's favourite; one at a time per recipe. */
  const storing = new Map<string, Promise<void>>();
  /** Favourites stored while a load runs: the load may have read the rows before them. */
  let storedDuringLoad = new Map<string, boolean>();

  const set = (next: Partial<StoreState>): void => {
    state = { ...state, ...next };
    for (const listener of listeners) listener();
  };
  /** What the hearts show: the stored favourites with the choices still being stored. */
  const shown = (): Set<string> => {
    const favorites = new Set(stored);
    for (const [id, on] of wanted) {
      if (on) favorites.add(id);
      else favorites.delete(id);
    }
    return favorites;
  };
  const setStored = (id: string, on: boolean): void => {
    if (on) stored.add(id);
    else stored.delete(id);
  };

  async function store(id: string, started: number): Promise<void> {
    try {
      // Repeats while the user changed their mind during the request.
      for (let on = wanted.get(id); on !== undefined && on !== stored.has(id); on = wanted.get(id)) {
        await (on ? favoriteApi.add(id) : favoriteApi.remove(id));
        if (started !== generation) return;
        setStored(id, on);
        storedDuringLoad.set(id, on);
      }
      wanted.delete(id);
    } catch (error) {
      if (started !== generation) return;
      wanted.delete(id);
      set({ favorites: shown() });
      throw error;
    } finally {
      if (started === generation) storing.delete(id);
    }
  }

  return {
    state: () => state,
    subscribe: (listener) => void listeners.push(listener),
    refresh() {
      running ??= (async () => {
        const started = generation;
        storedDuringLoad = new Map();
        set({ refreshing: true });
        try {
          const [recipes, names, favorites] = await Promise.all([api.loadAll(), api.loadMemberNames(), favoriteApi.load()]);
          // RLS answers a signed-in user who is not a member with empty results, not an error (VR-19).
          if (names.size === 0) throw new Error(MESSAGES.forbidden);
          if (started !== generation) return; // signed out meanwhile: drop the answer
          stored = new Set(favorites);
          for (const [id, on] of storedDuringLoad) setStored(id, on);
          set({ status: 'ready', refreshing: false, error: null, recipes: new Map(recipes.map((r) => [r.id, r])), names, favorites: shown() });
        } catch (error) {
          if (started !== generation) return;
          set({ refreshing: false, error: error instanceof Error ? error.message : String(error) });
        } finally {
          if (started === generation) running = null;
        }
      })();
      return running;
    },
    put(recipe) {
      set({ recipes: new Map(state.recipes).set(recipe.id, recipe) });
    },
    putAll(changed) {
      if (changed.length === 0) return;
      const recipes = new Map(state.recipes);
      for (const recipe of changed) recipes.set(recipe.id, recipe);
      set({ recipes });
    },
    delete(id) {
      const recipes = new Map(state.recipes);
      recipes.delete(id);
      set({ recipes });
    },
    toggleFavorite(id) {
      wanted.set(id, !state.favorites.has(id));
      set({ favorites: shown() });
      let pending = storing.get(id);
      if (pending === undefined) {
        pending = store(id, generation);
        storing.set(id, pending);
      }
      return pending;
    },
    clear() {
      generation += 1;
      running = null;
      stored = new Set();
      wanted.clear();
      storing.clear();
      set(EMPTY);
    },
  };
}
