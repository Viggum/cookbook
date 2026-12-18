import './app.css';
import { isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js';
import { APP_VERSION } from './app-version.ts';
import { createBackend } from './backend/client.ts';
import { checkSupabaseConfig } from './backend/config-check.ts';
import { backendErrorMessage, MESSAGES } from './backend/errors.ts';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config.ts';
import { setupServiceWorker } from './pwa/service-worker-client.ts';
import { HOME_HASH, LOGIN_HASH, parseRoute } from './router.ts';
import { byId } from './views/dom.ts';

const views = {
  loading: byId('loading'),
  error: byId('view-error'),
  login: byId('view-login'),
  home: byId('view-home'),
};
type ViewName = keyof typeof views;

function show(name: ViewName): void {
  for (const [key, view] of Object.entries(views)) view.hidden = key !== name;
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
  let signedInEmail: string | null = null;
  let signingOut = false;

  function render(): void {
    const route = parseRoute(location.hash);
    if (signedInEmail === null) {
      if (route.name !== 'login') return void location.replace(LOGIN_HASH);
      show('login');
      return;
    }
    if (route.name === 'login') return void location.replace(HOME_HASH);
    byId('home-user').textContent = signedInEmail;
    show('home');
  }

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
    if (event === 'SIGNED_OUT' && wasSignedIn && !signingOut) loginError.textContent = MESSAGES.sessionExpired;
    if (event === 'SIGNED_OUT') signingOut = false;
    // Never await Supabase calls inside this callback (supabase-js would deadlock); render is synchronous.
    if (event !== 'INITIAL_SESSION') render();
  });

  window.addEventListener('hashchange', render);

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
        render();
      })
      .catch((error: unknown) => showError(backendErrorMessage(error as object), restore));
  };
  restore();
}

byId('version').textContent = `Versio ${APP_VERSION}`;
setupServiceWorker({ appDir: '', status: byId('sw-status'), updateButton: byId<HTMLButtonElement>('update') });

try {
  const check = checkSupabaseConfig(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  if (check.status === 'missing') showError(MESSAGES.configMissing, null);
  else startApp(createBackend(check.config));
} catch (error) {
  showError(error instanceof Error ? error.message : String(error), null);
}
