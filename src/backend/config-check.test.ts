import { describe, expect, it } from 'vitest';
import { checkSupabaseConfig, injectSupabaseOrigin } from './config-check.ts';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../config.ts';

const URL_OK = 'https://abcdefghijklmnopqrst.supabase.co';
const KEY_OK = 'sb_publishable_AbC123-xyz_9';

describe('checkSupabaseConfig', () => {
  it('reports a project that is not set yet', () => {
    expect(checkSupabaseConfig('', '')).toEqual({ status: 'missing' });
  });

  it('accepts a project URL and a publishable key', () => {
    expect(checkSupabaseConfig(`${URL_OK}/`, ` ${KEY_OK} `)).toEqual({
      status: 'ok',
      config: { origin: URL_OK, publishableKey: KEY_OK },
    });
  });

  it('rejects the secret key (TS-04)', () => {
    expect(() => checkSupabaseConfig(URL_OK, 'sb_secret_AbC123')).toThrow(/SALAINEN/);
  });

  it.each([
    ['http, not https', 'http://abc.supabase.co', KEY_OK],
    ['another domain', 'https://abc.supabase.co.example.com', KEY_OK],
    ['a path', 'https://abc.supabase.co/rest/v1', KEY_OK],
    ['URL without key', URL_OK, ''],
    ['legacy JWT key', URL_OK, 'eyJhbGciOiJIUzI1NiJ9.e30.x'],
  ])('rejects %s', (_label, url, key) => {
    expect(() => checkSupabaseConfig(url, key)).toThrow();
  });

  it('accepts the committed src/config.ts', () => {
    expect(() => checkSupabaseConfig(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)).not.toThrow();
  });
});

describe('injectSupabaseOrigin', () => {
  const html = `<meta content="default-src 'self'; connect-src 'self' __SUPABASE_ORIGIN__; object-src 'none'" />`;

  it('writes the project origin into the CSP', () => {
    expect(injectSupabaseOrigin(html, URL_OK)).toContain(`connect-src 'self' ${URL_OK};`);
  });

  it('allows only the own origin while the project is not set', () => {
    expect(injectSupabaseOrigin(html, null)).toContain("connect-src 'self';");
  });

  it('fails if the placeholder is missing', () => {
    expect(() => injectSupabaseOrigin('<meta />', URL_OK)).toThrow();
  });
});
