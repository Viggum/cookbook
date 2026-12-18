/**
 * The recipes in memory (B2: all recipe texts are loaded when the app opens),
 * the members' display names, and the state of the last load (VR-04, VR-19).
 */
import { MESSAGES } from '../backend/errors.ts';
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
}

export interface Store {
  state(): StoreState;
  subscribe(listener: () => void): void;
  /** Loads everything again; concurrent calls share one request. */
  refresh(): Promise<void>;
  put(recipe: Recipe): void;
  delete(id: string): void;
  clear(): void;
}

export function createStore(api: RecipeApi): Store {
  let state: StoreState = { status: 'loading', refreshing: false, error: null, recipes: new Map(), names: new Map() };
  const listeners: (() => void)[] = [];
  let running: Promise<void> | null = null;
  /** Bumped by clear(): an answer to a request made before it is dropped. */
  let generation = 0;

  const set = (next: Partial<StoreState>): void => {
    state = { ...state, ...next };
    for (const listener of listeners) listener();
  };

  return {
    state: () => state,
    subscribe: (listener) => void listeners.push(listener),
    refresh() {
      running ??= (async () => {
        const started = generation;
        set({ refreshing: true });
        try {
          const [recipes, names] = await Promise.all([api.loadAll(), api.loadMemberNames()]);
          // RLS answers a signed-in user who is not a member with empty results, not an error (VR-19).
          if (names.size === 0) throw new Error(MESSAGES.forbidden);
          if (started !== generation) return; // signed out meanwhile: drop the answer
          set({ status: 'ready', refreshing: false, error: null, recipes: new Map(recipes.map((r) => [r.id, r])), names });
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
    delete(id) {
      const recipes = new Map(state.recipes);
      recipes.delete(id);
      set({ recipes });
    },
    clear() {
      generation += 1;
      running = null;
      set({ status: 'loading', refreshing: false, error: null, recipes: new Map(), names: new Map() });
    },
  };
}
