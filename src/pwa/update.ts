/**
 * Manual update of the home-screen app (settings → Versio). iOS may keep an old
 * service worker for a long time; these let the user check the published
 * version and, if needed, reinstall the newest one.
 */

/** VERSION of a public/sw.js text, or null when it cannot be read. */
export function serviceWorkerVersion(source: string): string | null {
  return /^const VERSION = '([^']+)';$/m.exec(source)?.[1] ?? null;
}

/** This app's shell caches only: other apps on the same origin keep theirs (A8). */
export function ownShellCaches(names: readonly string[], appId: string): string[] {
  return names.filter((name) => name.startsWith(`${appId}-shell-`));
}

/** The version published on the server; throws when offline or unreadable. */
export async function publishedVersion(scope: string): Promise<string> {
  const response = await fetch(`${scope}sw.js`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const version = serviceWorkerVersion(await response.text());
  if (version === null) throw new Error('versionumeroa ei löytynyt');
  return version;
}

/**
 * Removes this app's cached files and service worker and loads the page again
 * from the network. Sign-in and drafts (localStorage) are kept. Checks the
 * network first, so an offline phone never loses the app it has.
 */
export async function reinstall(scope: string, appId: string, registration: ServiceWorkerRegistration): Promise<void> {
  await publishedVersion(scope);
  const names = await caches.keys();
  await Promise.all(ownShellCaches(names, appId).map((name) => caches.delete(name)));
  await registration.unregister();
  location.reload();
}
