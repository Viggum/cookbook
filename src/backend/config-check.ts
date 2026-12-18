/**
 * Checks the Supabase settings of src/config.ts. Used both by the app and by
 * the build (vite.config.ts), which writes the project origin into the CSP.
 */

export interface SupabaseConfig {
  /** e.g. https://abcdefghijklmnopqrst.supabase.co */
  origin: string;
  publishableKey: string;
}

export type ConfigCheck = { status: 'missing' } | { status: 'ok'; config: SupabaseConfig };

const PROJECT_URL = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/;

/**
 * 'missing' while both values are empty (before the project exists). A value
 * of the wrong form throws, so a mistake fails the tests and the build instead
 * of reaching the iPhone. The secret key is rejected explicitly (TS-04).
 */
export function checkSupabaseConfig(url: string, key: string): ConfigCheck {
  const trimmedUrl = url.trim();
  const trimmedKey = key.trim();
  if (trimmedUrl === '' && trimmedKey === '') return { status: 'missing' };

  if (trimmedKey.startsWith('sb_secret_')) {
    throw new Error('src/config.ts: tämä on Supabasen SALAINEN avain. Käytä julkista avainta (sb_publishable_…) ja vaihda salainen avain hallintapaneelissa.');
  }
  if (!PROJECT_URL.test(trimmedUrl)) {
    throw new Error('src/config.ts: SUPABASE_URL ei ole muotoa https://<projekti>.supabase.co');
  }
  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(trimmedKey)) {
    throw new Error('src/config.ts: SUPABASE_PUBLISHABLE_KEY ei ole julkinen avain (sb_publishable_…)');
  }
  return { status: 'ok', config: { origin: new URL(trimmedUrl).origin, publishableKey: trimmedKey } };
}

/** Placeholder in index.html's CSP that the build replaces with the project origin (TS-06). */
export const CSP_ORIGIN_PLACEHOLDER = '__SUPABASE_ORIGIN__';

/** Replaces the CSP placeholder with the origin, or removes it while the project is not set. */
export function injectSupabaseOrigin(html: string, origin: string | null): string {
  if (!html.includes(` ${CSP_ORIGIN_PLACEHOLDER}`)) throw new Error(`index.html: CSP placeholder ${CSP_ORIGIN_PLACEHOLDER} missing`);
  return html.replaceAll(` ${CSP_ORIGIN_PLACEHOLDER}`, origin ? ` ${origin}` : '');
}
