import { expect, it } from 'vitest';
import source from '../../public/sw.js?raw';
import { APP_VERSION } from '../app-version.ts';
import { ownShellCaches, serviceWorkerVersion } from './update.ts';

it('reads the version from the published service worker', () => {
  expect(serviceWorkerVersion(source)).toBe(APP_VERSION);
  expect(serviceWorkerVersion("const VERSION = '1.2.3';\n")).toBe('1.2.3');
  expect(serviceWorkerVersion('<!doctype html><title>404</title>')).toBeNull();
});

it("removes only this app's shell caches on reinstall (A8)", () => {
  const names = ['cookbook-shell-0.1.0', 'cookbook-shell-0.2.0', 'cookbook-images', 'cookbook-draft-images', 'pwa-apps-shell-1.0.0', 'shell-cookbook'];
  expect(ownShellCaches(names, 'cookbook')).toEqual(['cookbook-shell-0.1.0', 'cookbook-shell-0.2.0']);
});
