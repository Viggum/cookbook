/**
 * Copied from Viggum/pwa-apps (shared/pwa/service-worker-client.ts).
 * Registers an app's own service worker (scope = the app's directory)
 * and shows its status. A new version is detected automatically but taken
 * into use only when the user presses the update button. Added here: a manual
 * update check and reinstall (./update.ts).
 */
import { publishedVersion, reinstall } from './update.ts';

export interface ServiceWorkerUi {
  /** Directory of the app below the site base; "" when the app is the whole site, as here. */
  appDir: string;
  /** Receives a one-line status text. */
  status: HTMLElement;
  /** Hidden until a new version is waiting. */
  updateButton: HTMLButtonElement;
  /** Version of the running page (src/app-version.ts). */
  currentVersion: string;
  /** Prefix of the app's cache names (src/app-id.ts). */
  appId: string;
  /** "Tarkista päivitys": compares the published version with the running one. */
  checkButton: HTMLButtonElement;
  /** "Asenna uusin versio uudelleen": drops the cached app and loads it again. */
  reinstallButton: HTMLButtonElement;
}

export function setupServiceWorker({ appDir, status, updateButton, currentVersion, appId, checkButton, reinstallButton }: ServiceWorkerUi): void {
  updateButton.hidden = true;
  checkButton.hidden = true;
  reinstallButton.hidden = true;

  if (!('serviceWorker' in navigator)) {
    status.textContent = 'Service worker ei ole tuettu tässä selaimessa.';
    return;
  }
  if (import.meta.env.DEV) {
    status.textContent = 'Service worker ei ole käytössä kehityspalvelimella (kokeile: npm run build && npm run preview).';
    return;
  }

  const scope = `${import.meta.env.BASE_URL}${appDir}`;
  const container = navigator.serviceWorker;

  container.addEventListener('message', (event: MessageEvent) => {
    const data: unknown = event.data;
    if (isVersionMessage(data)) status.textContent = `Service worker aktiivinen · ${data.appId} versio ${data.version}`;
  });

  // Reload once the user-approved new version has taken control.
  let reloading = false;
  container.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    location.reload();
  });

  const offerUpdate = (worker: ServiceWorker): void => {
    updateButton.hidden = false;
    updateButton.onclick = () => {
      updateButton.disabled = true;
      worker.postMessage({ type: 'SKIP_WAITING' });
    };
  };

  const setupManualUpdate = (registration: ServiceWorkerRegistration): void => {
    checkButton.hidden = false;
    reinstallButton.hidden = false;
    checkButton.onclick = async () => {
      checkButton.disabled = true;
      status.textContent = 'Tarkistetaan päivitystä…';
      try {
        const published = await publishedVersion(scope);
        await registration.update();
        if (published === currentVersion) {
          status.textContent = `Käytössä on uusin versio ${currentVersion}.`;
        } else if (registration.waiting || registration.installing) {
          status.textContent = `Versio ${published} löytyi. Päivityspainike tulee näkyviin, kun se on ladattu.`;
        } else {
          status.textContent = `Julkaistu versio on ${published}, käytössä ${currentVersion}. Jos päivityspainike ei tule näkyviin, valitse "Asenna uusin versio uudelleen".`;
        }
      } catch {
        status.textContent = 'Päivitystä ei voitu tarkistaa. Tarkista verkkoyhteys.';
      } finally {
        checkButton.disabled = false;
      }
    };
    reinstallButton.onclick = async () => {
      reinstallButton.disabled = true;
      status.textContent = 'Asennetaan uusinta versiota…';
      try {
        await reinstall(scope, appId, registration);
      } catch {
        status.textContent = 'Uudelleenasennus ei onnistunut, eikä mitään poistettu. Tarkista verkkoyhteys.';
        reinstallButton.disabled = false;
      }
    };
  };

  container
    .register(`${scope}sw.js`, { scope })
    .then((registration) => {
      if (registration.waiting && container.controller) offerUpdate(registration.waiting);
      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        installing?.addEventListener('statechange', () => {
          if (installing.state === 'installed' && container.controller) offerUpdate(installing);
        });
      });
      // A home-screen app is rarely reloaded: check for updates when it comes to the foreground.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registration.update().catch(() => undefined);
      });
      setupManualUpdate(registration);
      return container.ready;
    })
    .then((registration) => {
      status.textContent = 'Service worker rekisteröity.';
      registration.active?.postMessage({ type: 'GET_VERSION' });
    })
    .catch((error: unknown) => {
      status.textContent = `Service workerin rekisteröinti epäonnistui: ${String(error)}`;
    });
}

interface VersionMessage {
  type: 'VERSION';
  appId: string;
  version: string;
}

function isVersionMessage(data: unknown): data is VersionMessage {
  if (typeof data !== 'object' || data === null) return false;
  const message = data as Record<string, unknown>;
  return message.type === 'VERSION' && typeof message.appId === 'string' && typeof message.version === 'string';
}
