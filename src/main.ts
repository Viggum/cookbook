import './app.css';
import { isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js';
import { APP_ID } from './app-id.ts';
import { APP_VERSION } from './app-version.ts';
import { createBackend } from './backend/client.ts';
import { checkSupabaseConfig } from './backend/config-check.ts';
import { backendErrorMessage, MESSAGES } from './backend/errors.ts';
import { createFavoriteApi } from './backend/favorites.ts';
import { createImageApi } from './backend/images.ts';
import { createRecipeApi } from './backend/recipes.ts';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config.ts';
import { setupServiceWorker } from './pwa/service-worker-client.ts';
import { hashes, parseRoute } from './router.ts';
import { createDraftImages, DRAFT_IMAGE_CACHE } from './state/draft-images.ts';
import { listDrafts } from './state/drafts.ts';
import { createImageStore, createImageUrls, IMAGE_CACHE, openNamedCache } from './state/image-cache.ts';
import { createStore } from './state/store.ts';
import { byId, closeQuestion } from './views/dom.ts';
import type { Favorites } from './views/cards.ts';
import { closeEditor, openEditor, type EditDeps } from './views/edit.ts';
import { renderFavorites } from './views/favorites-view.ts';
import { renderHome } from './views/home.ts';
import { focusListSearch, renderList, resetListFilter, setupListFilter, setupPullToRefresh, showRefreshing } from './views/list.ts';
import { renderRecipe } from './views/recipe-view.ts';
import { setupSearchBenchmark } from './views/search-benchmark.ts';
import { resetBackup, setupBackup } from './views/backup-view.ts';
import { createScreenWakeLock } from './views/wake-lock.ts';
import { listDrawText, startupTimeText } from './core/startup-time.ts';
import { readRecent, rememberRecent } from './state/preferences.ts';
import { setupTheme } from './views/theme.ts';
import { hideToast, showToast } from './views/toast.ts';

setupTheme(); // VR-25: before anything is drawn

const isVisible = (): boolean => document.visibilityState === 'visible';
const screenLock = createScreenWakeLock('wakeLock' in navigator ? navigator.wakeLock : undefined, isVisible);
document.addEventListener('visibilitychange', () => {
  if (isVisible()) screenLock.resume();
});

const views = {
  loading: byId('loading'),
  error: byId('view-error'),
  login: byId('view-login'),
  home: byId('view-home'),
  list: byId('view-list'),
  favorites: byId('view-favorites'),
  recipe: byId('view-recipe'),
  edit: byId('view-edit'),
  settings: byId('view-settings'),
};
type ViewName = keyof typeof views;

/** The tabs of the tab bar (VR-20). */
const TABS: readonly ViewName[] = ['home', 'list', 'favorites', 'settings'];
/** The tabs with recipe cards: a recipe opened from one returns to it, and its scroll position is kept. */
type CardTab = 'home' | 'list' | 'favorites';
const isCardTab = (name: ViewName): name is CardTab => name === 'home' || name === 'list' || name === 'favorites';
const tabLinks = [...document.querySelectorAll<HTMLAnchorElement>('#tabbar a[data-tab]')];

let current: ViewName = 'loading';
/** Where Koti, Reseptit and Suosikit were scrolled when left (HS-09: back from a recipe returns there). */
const scrolls = new Map<ViewName, number>();
/** The tab a recipe was opened from: its back button and the form's Peruuta return there. */
let lastTab: CardTab = 'home';
const tabHash = (): string => (lastTab === 'list' ? hashes.list : lastTab === 'favorites' ? hashes.favorites : hashes.home);

function show(name: ViewName): void {
  if (name === current) return;
  if (isCardTab(current)) scrolls.set(current, window.scrollY);
  for (const [key, view] of Object.entries(views)) view.hidden = key !== name;
  current = name;
  screenLock.setWanted(name === 'recipe'); // VR-07
  const tabbed = TABS.includes(name);
  byId('tabbar').hidden = !tabbed;
  document.body.classList.toggle('has-tabs', tabbed);
  byId('fab').hidden = name !== 'home' && name !== 'list';
  for (const link of tabLinks) {
    if (link.dataset.tab === name) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (isCardTab(name)) lastTab = name;
  else showRefreshing(false); // "Päivitetään…" belongs to the card tabs (it sits above the views)
  // Back to a card tab returns to where it was; any other view opens at its top.
  window.scrollTo(0, scrolls.get(name) ?? 0);
}

/** VR-19: a clear message instead of an empty page. */
function showError(message: string, retry: (() => void) | null): void {
  byId('error-text').textContent = message;
  const button = byId<HTMLButtonElement>('error-retry');
  button.hidden = retry === null;
  button.onclick = retry;
  show('error');
}

function startApp(backend: SupabaseClient): void {
  const form = byId<HTMLFormElement>('login-form');
  const email = byId<HTMLInputElement>('login-email');
  const password = byId<HTMLInputElement>('login-password');
  const loginError = byId('login-error');
  const submit = byId<HTMLButtonElement>('login-submit');
  const api = createRecipeApi(backend);
  const favoriteApi = createFavoriteApi(backend);
  const store = createStore(api, favoriteApi);
  const images = createImageApi(backend);
  const imageStore = createImageStore(openNamedCache(IMAGE_CACHE), (path) => images.download(path));
  // EV-05: every thumbnail of the list stays in memory; full-size images only a few at a time.
  const thumbs = createImageUrls(imageStore, Number.POSITIVE_INFINITY);
  const fullImages = createImageUrls(imageStore, 3);
  const editDeps: EditDeps = {
    api,
    images,
    imageStore,
    fullImages,
    draftImages: createDraftImages(openNamedCache(DRAFT_IMAGE_CACHE)),
    newId: () => crypto.randomUUID(),
    backHash: tabHash,
  };
  let signedInEmail: string | null = null;
  let signedInUserId: string | null = null;
  let signingOut = false;
  /** EV-02: set when the app opens with a saved session; the first ready list is then timed once. */
  let measureStartup = false;
  let startup: { ms: number; recipes: number } | null = null;
  /** EV-02: how long the Reseptit tab took to draw its cards the first time (decision 0009). */
  let listDraw: { ms: number; recipes: number } | null = null;
  let listDrawPending = false;
  /** VR-24: the hearts show the store's favourites; a failed save returns the heart and says why. */
  const favorites: Favorites = {
    has: (id) => store.state().favorites.has(id),
    toggle: (id) =>
      void store.toggleFavorite(id).catch((error: unknown) => showToast(`Suosikkia ei tallennettu. ${error instanceof Error ? error.message : String(error)}`)),
  };
  /** VR-21: the recipe last recorded as viewed, so a background refresh does not record it again. */
  let viewed: string | null = null;

  /** EV-02: the first view with the recipes (Koti, or Reseptit) is timed once after a cold start. */
  const timeStartup = (state: ReturnType<typeof store.state>): void => {
    if (!measureStartup || state.status !== 'ready' || state.error !== null) return;
    measureStartup = false;
    const recipes = state.recipes.size;
    // Measured once the browser has drawn the view (time from opening the app: performance.now).
    requestAnimationFrame(() => setTimeout(() => (startup = { ms: performance.now(), recipes }), 0));
  };

  /** After a successful load: the device cache keeps only images that recipes still use (EV-05). */
  const pruneImages = (): void => {
    const { status, error, recipes } = store.state();
    if (status !== 'ready' || error !== null) return;
    const used = new Set([...recipes.values()].flatMap((r) => (r.image ? [r.image.imagePath, r.image.thumbPath] : [])));
    void imageStore.prune(used);
  };

  // Never inside onAuthStateChange: a Supabase request there would wait for the auth lock forever.
  const refresh = (): void => void setTimeout(() => void store.refresh().then(pruneImages), 0);

  function render(): void {
    const route = parseRoute(location.hash);
    if (signedInEmail === null) {
      closeQuestion();
      closeEditor();
      if (route.name !== 'login') return void location.replace(hashes.login);
      show('login');
      return;
    }
    if (route.name === 'login') return void location.replace(hashes.home);
    if (route.name !== 'edit' && route.name !== 'new') closeEditor();
    if (route.name !== 'recipe') viewed = null;

    const state = store.state();
    // EV-02 times only an opening that goes straight to the recipes, loaded without an error.
    if ((route.name !== 'home' && route.name !== 'list') || state.error !== null) measureStartup = false;
    switch (route.name) {
      case 'home':
        renderHome(state, listDrafts(localStorage), readRecent(localStorage), { refresh, thumbs, favorites });
        showRefreshing(state.refreshing);
        show('home');
        timeStartup(state);
        break;
      case 'list': {
        // EV-02 (decision 0009): the first drawing of all the cards is timed once per app run.
        const timeDraw = listDraw === null && !listDrawPending && state.status === 'ready' && state.error === null;
        const drawStart = performance.now();
        renderList(state, listDrafts(localStorage), { refresh, thumbs, favorites });
        showRefreshing(state.refreshing);
        show('list');
        timeStartup(state);
        if (timeDraw) {
          listDrawPending = true;
          const recipes = state.recipes.size;
          requestAnimationFrame(() => setTimeout(() => (listDraw = { ms: performance.now() - drawStart, recipes }), 0));
        }
        break;
      }
      case 'favorites':
        renderFavorites(state, listDrafts(localStorage), { refresh, thumbs, favorites });
        showRefreshing(state.refreshing);
        show('favorites');
        break;
      case 'recipe':
        renderRecipe(state, route.id, fullImages, tabHash(), favorites);
        show('recipe');
        if (viewed !== route.id && state.recipes.has(route.id)) {
          viewed = route.id;
          rememberRecent(localStorage, route.id); // VR-21, on this device only
        }
        break;
      // The form is filled once; later store changes do not touch what is being typed.
      case 'new':
        openEditor(null, editDeps, store);
        show('edit');
        break;
      case 'edit':
        if (openEditor(route.id, editDeps, store)) {
          show('edit');
        } else {
          renderRecipe(state, route.id, fullImages, tabHash(), favorites); // still loading, or not found
          show('recipe');
        }
        break;
      case 'settings':
        byId('settings-user').textContent = signedInEmail;
        byId('startup-time').textContent = startupTimeText(startup?.ms ?? null, startup?.recipes ?? 0);
        byId('list-draw-time').textContent = listDrawText(listDraw?.ms ?? null, listDraw?.recipes ?? 0);
        show('settings');
        break;
    }
  }

  store.subscribe(() => {
    if (signedInEmail !== null) render();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    loginError.textContent = '';
    if (email.value.trim() === '' || password.value === '') {
      loginError.textContent = 'Anna sähköposti ja salasana.';
      return;
    }
    submit.disabled = true;
    backend.auth
      .signInWithPassword({ email: email.value.trim(), password: password.value })
      .then(({ error }) => {
        if (error) loginError.textContent = backendErrorMessage(error);
        else password.value = '';
      })
      .catch((error: unknown) => (loginError.textContent = backendErrorMessage(error as object)))
      .finally(() => (submit.disabled = false));
  });

  byId('sign-out').addEventListener('click', () => {
    signingOut = true;
    // Local scope: ends the session on this device even when the backend does not answer.
    void backend.auth.signOut({ scope: 'local' });
  });

  backend.auth.onAuthStateChange((event, session) => {
    const wasSignedIn = signedInEmail !== null;
    signedInEmail = session?.user.email ?? null;
    signedInUserId = session?.user.id ?? null;
    if (event === 'SIGNED_OUT' && wasSignedIn && !signingOut) loginError.textContent = MESSAGES.sessionExpired;
    if (event === 'SIGNED_OUT') signingOut = false;
    if (signedInEmail === null) {
      store.clear();
      thumbs.clear();
      fullImages.clear();
      resetListFilter();
      resetBackup();
      hideToast();
      scrolls.clear();
      measureStartup = false;
    }
    else if (!wasSignedIn && event !== 'INITIAL_SESSION') refresh();
    // Never await Supabase calls inside this callback (supabase-js would deadlock); render is synchronous.
    if (event !== 'INITIAL_SESSION') render();
  });

  window.addEventListener('hashchange', render);

  // VR-04: the list is fetched again whenever the app comes back to the screen.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && signedInEmail !== null) refresh();
  });
  // Not while the filter sheet or a question is open: the sheet scrolls on its own (review V6).
  const pullActive = (): boolean => signedInEmail !== null && isCardTab(current) && document.querySelector('dialog[open]') === null;
  setupPullToRefresh(pullActive, refresh);
  // VR-17: the changed recipes go to the store, unless the user signed out (or changed) meanwhile.
  setupListFilter({
    removeTag: async (tag) => {
      const user = signedInUserId;
      try {
        const changed = await api.removeTag(tag);
        if (user !== null && signedInUserId === user) store.putAll(changed);
      } catch (error) {
        // The answer may have been lost after the database removed the tag: show what is stored.
        if (user !== null && signedInUserId === user) refresh();
        throw error;
      }
    },
  });
  // The home view's search field opens Reseptit with the keyboard: the focus must happen within the tap (iOS).
  byId('home-search').addEventListener('click', () => {
    location.assign(hashes.list);
    render();
    focusListSearch();
  });
  // A tap on the tab that is already open scrolls it to the top (iOS convention).
  for (const link of tabLinks) {
    link.addEventListener('click', (event) => {
      if (link.dataset.tab !== current) return;
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
  setupSearchBenchmark();
  setupBackup({
    exportDeps: () =>
      signedInUserId === null
        ? null
        : { api, image: (path) => imageStore.blob(path), appVersion: APP_VERSION, favorites: favoriteApi, currentUserId: signedInUserId },
    restoreDeps: () => (signedInUserId === null ? null : { api, images, favorites: favoriteApi, currentUserId: signedInUserId }),
    refresh,
  });

  const restore = (): void => {
    show('loading');
    backend.auth
      .getSession()
      .then(({ data, error }) => {
        // An expired access token is refreshed here. A network failure keeps the session and offers a retry;
        // a rejected refresh token ends the session (VR-19: "istunto vanhentunut").
        if (error && isAuthRetryableFetchError(error)) return showError(backendErrorMessage(error), restore);
        if (error) loginError.textContent = backendErrorMessage(error);
        signedInEmail = data.session?.user.email ?? null;
        signedInUserId = data.session?.user.id ?? null;
        measureStartup = signedInEmail !== null;
        if (signedInEmail !== null) refresh();
        render();
      })
      .catch((error: unknown) => showError(backendErrorMessage(error as object), restore));
  };
  restore();
}

byId('version').textContent = `Versio ${APP_VERSION}`;
setupServiceWorker({
  appDir: '',
  status: byId('sw-status'),
  updateButton: byId<HTMLButtonElement>('update'),
  currentVersion: APP_VERSION,
  appId: APP_ID,
  checkButton: byId<HTMLButtonElement>('check-update'),
  reinstallButton: byId<HTMLButtonElement>('reinstall'),
});

try {
  const check = checkSupabaseConfig(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  if (check.status === 'missing') showError(MESSAGES.configMissing, null);
  else startApp(createBackend(check.config));
} catch (error) {
  showError(error instanceof Error ? error.message : String(error), null);
}
