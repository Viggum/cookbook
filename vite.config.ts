import { defineConfig, type Plugin } from 'vitest/config';
import { checkSupabaseConfig, injectSupabaseOrigin } from './src/backend/config-check.ts';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './src/config.ts';

/**
 * Writes the Supabase project origin from src/config.ts into the CSP of
 * index.html (TS-06), so the address is set in one place only. A malformed
 * config (or the secret key) fails the build.
 */
function supabaseCsp(): Plugin {
  const check = checkSupabaseConfig(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  const origin = check.status === 'ok' ? check.config.origin : null;
  return { name: 'supabase-csp', transformIndexHtml: (html) => injectSupabaseOrigin(html, origin) };
}

/**
 * The dev server injects CSS as inline <style> elements, which the strict CSP
 * blocks. Relax style-src for the dev server only; production builds keep the
 * CSP exactly as written (copied from Viggum/pwa-apps).
 */
function allowInlineStylesInDev(): Plugin {
  return {
    name: 'allow-inline-styles-in-dev',
    apply: 'serve',
    transformIndexHtml: (html) => html.replace("style-src 'self'", "style-src 'self' 'unsafe-inline'"),
  };
}

export default defineConfig({
  // Resolve the root from the working directory. Otherwise, on Windows, the root and
  // module paths can differ in drive-letter case (C: vs c:), which loads Vitest twice.
  root: '.',
  base: '/cookbook/',
  plugins: [supabaseCsp(), allowInlineStylesInDev()],
  test: {
    include: ['**/*.test.ts'],
    exclude: ['node_modules/**', 'dist/**'],
  },
});
