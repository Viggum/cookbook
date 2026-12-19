import { expect, it } from 'vitest';
import html from '../../index.html?raw';
import manifestSource from '../../public/manifest.webmanifest?raw';

/**
 * Static checks of the page (PWA/iOS checklist, adapted from Viggum/pwa-apps):
 * manifest scoped to /cookbook/, own icons, a strict CSP, no inline or
 * third-party scripts.
 */
const icons = import.meta.glob('/public/icons/*.png');

function cspOf(page: string): string {
  const match = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(page);
  if (!match?.[1]) throw new Error('No CSP meta tag');
  return match[1];
}

function directive(name: string): string | undefined {
  return new RegExp(`(?:^|;\\s*)${name} ([^;]+)`).exec(cspOf(html))?.[1]?.trim();
}

it('has a strict CSP (TS-06)', () => {
  const csp = cspOf(html);
  expect(csp).toContain("default-src 'self'");
  expect(directive('script-src')).toBe("'self'");
  expect(csp).toContain("object-src 'none'");
  expect(csp).toContain("base-uri 'none'");
  expect(csp).toContain("form-action 'none'");
  expect(csp).not.toContain("'unsafe-inline'");
  expect(csp).not.toContain("'unsafe-eval'");
  // Recipe images are shown as object URLs of files fetched signed in (TS-03, EV-05); never other origins.
  expect(directive('img-src')).toBe("'self' blob:");
});

it('connects only to its own origin and the Supabase project written in by the build (TS-06)', () => {
  expect(directive('connect-src')).toBe("'self' __SUPABASE_ORIGIN__");
});

it('has no inline or external scripts', () => {
  const tags = [...html.matchAll(/<script\b[^>]*>/g)].map(([tag]) => tag);
  expect(tags.length).toBeGreaterThan(0);
  for (const tag of tags) expect(tag).toMatch(/\bsrc="\.\//);
});

it('manifest is scoped to /cookbook/ (A8)', () => {
  const manifest = JSON.parse(manifestSource) as Record<string, unknown>;
  // Per the Web App Manifest spec: start_url and scope resolve against the
  // manifest URL, id against the ORIGIN of start_url.
  const manifestUrl = new URL('https://example.github.io/cookbook/manifest.webmanifest');
  const appUrl = 'https://example.github.io/cookbook/';
  const startUrl = new URL(String(manifest.start_url), manifestUrl);
  expect(startUrl.href).toBe(appUrl);
  expect(new URL(String(manifest.scope), manifestUrl).href).toBe(appUrl);
  expect(new URL(String(manifest.id), startUrl.origin).href).toBe(appUrl);
  expect(manifest.display).toBe('standalone');
  expect(manifest.name).toBe('Reseptikirja');
  expect(manifest.short_name).toEqual(expect.any(String));

  const entries = manifest.icons as { src: string; sizes: string }[];
  expect(entries.map((icon) => icon.sizes).sort()).toEqual(['192x192', '512x512']);
  for (const icon of entries) expect(icons).toHaveProperty(`/public/${icon.src}`);
});

it('page links its manifest and an apple-touch-icon', () => {
  expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
  expect(html).toContain('<link rel="apple-touch-icon" href="/icons/icon-180.png" />');
  expect(icons).toHaveProperty('/public/icons/icon-180.png');
  expect(html).toContain('<meta name="apple-mobile-web-app-title" content="Reseptikirja" />');
});
