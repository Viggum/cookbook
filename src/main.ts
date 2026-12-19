import './app.css';
import { isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js';
import { APP_ID } from './app-id.ts';
import { APP_VERSION } from './app-version.ts';
import { createBackend } from './backend/client.ts';
import { checkSupabaseConfig } from './backend/config-check.ts';
import { backendErrorMessage, MESSAGES } from './backend/errors.ts';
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
import { closeEditor, openEditor, type EditDeps } from './views/edit.ts';
import { renderList, resetListFilter, setupListFilter, setupPullToRefresh, showRefreshing } from './views/list.ts';
import { renderRecipe } from './views/recipe-view.ts';
import { setupSearchBenchmark } from './views/search-benchmark.ts';
import { resetBackup, setupBackup } from './views/backup-view.ts';
import { createScreenWakeLock } from './views/wake-lock.ts';
import { startupTimeText } from './core/startup-time.ts';

const isVisible = (): boolean => document.visibilityState === 'visible';
const screenLock = createScreenWakeLock('wakeLock' in navigator ? navigator.wakeLock : undefined, isVisible);
document.addEventListener('visibilitychange', () => {
  if (isVisible()) screenLock.resume();
});

const views = {
  loading: byId('loading'),
  error: byId('view-error'),
  login: byId('view-login'),
  list: byId('view-list'),
  recipe: byId('view-recipe'),
  edit: byId('view-edit'),
  settings: byId('view-settings'),
};
type ViewName = keyof typeof views;

let current: ViewName = 'loading';
let listScroll = 0;

function show(name: ViewName): void {
  if (name === current) return;
  if (current === 'list') listScroll = window.scrollY;
  for (const [key, view] of Object.entries(views)) view.hidden = key !== name;
  current = name;
  screenLock.setWanted(name === 'recipe'); // VR-07
  // Back to the list returns to where it was; any other view opens at its top.
  window.scrollTo(0, name === 'list' ? listScroll : 0);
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
  const store = createStore(api);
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
  };
  let signedInEmail: string | null = null;
  let signedInUserId: string | null = null;
  let signingOut = false;
  /** EV-02: set when the app opens with a saved session; the first ready list is then timed once. */
  let measureStartup = false;
  let startup: { ms: number; recipes: number } | null = null;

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
    if (route.name === 'login') return void location.replace(hashes.list);
    if (route.name !== 'edit' && route.name !== 'new') closeEditor();

    const state = store.state();
    // EV-02 times only an opening that goes straight to a successfully loaded list.
    if (route.name !== 'list' || state.error !== null) measureStartup = false;
    switch (route.name) {
      case 'list':
        renderList(state, listDrafts(localStorage), { refresh, thumbs });
        showRefreshing(state.refreshing);
        show('list');
        if (measureStartup && state.status === 'ready' && state.error === null) {
          measureStartup = false;
          const recipes = state.recipes.size;
          // Measured once the browser has drawn the list (time from opening the app: performance.now).
          requestAnimationFrame(() => setTimeout(() => (startup = { ms: performance.now(), recipes }), 0));
        }
        break;
      case 'recipe':
        renderRecipe(state, route.id, fullImages);
        show('recipe');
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
          renderRecipe(state, route.id, fullImages); // still loading, or not found
          show('recipe');
        }
        break;
      case 'settings':
        byId('settings-user').textContent = signedInEmail;
        byId('startup-time').textContent = startupTimeText(startup?.ms ?? null, startup?.recipes ?? 0);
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
  setupPullToRefresh(() => signedInEmail !== null && current === 'list', refresh);
  setupListFilter();
  setupSearchBenchmark();
  setupBackup({
    exportDeps: { api, image: (path) => imageStore.blob(path), appVersion: APP_VERSION },
    restoreDeps: () => (signedInUserId === null ? null : { api, images, currentUserId: signedInUserId }),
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
