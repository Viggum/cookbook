import { describe, expect, it } from 'vitest';
import { backendErrorMessage, MESSAGES } from './errors.ts';

describe('backendErrorMessage (VR-19)', () => {
  it.each([
    ['wrong email or password', { name: 'AuthApiError', code: 'invalid_credentials', status: 400 }, MESSAGES.invalidCredentials],
    ['too many attempts (code)', { name: 'AuthApiError', code: 'over_request_rate_limit', status: 429 }, MESSAGES.rateLimited],
    ['too many attempts (status)', { status: 429 }, MESSAGES.rateLimited],
    ['no network', { name: 'AuthRetryableFetchError', status: 0 }, MESSAGES.unreachable],
    ['gateway error', { name: 'AuthRetryableFetchError', status: 503 }, MESSAGES.unreachable],
    ['unknown server error', { name: 'AuthUnknownError', status: 540 }, MESSAGES.unreachable],
    ['expired session', { name: 'AuthApiError', code: 'refresh_token_not_found', status: 400 }, MESSAGES.sessionExpired],
    ['database: JWT expired', { code: 'PGRST301', status: 401 }, MESSAGES.sessionExpired],
    ['database: no response', { code: '', status: 0 }, MESSAGES.unreachable],
    ['database: row-level security', { code: '42501', status: 403 }, MESSAGES.forbidden],
  ])('%s', (_label, error, expected) => {
    expect(backendErrorMessage(error)).toBe(expected);
  });

  it('names the code of an unexpected error', () => {
    expect(backendErrorMessage({ code: 'user_banned', status: 403 })).toBe('Toiminto epäonnistui (user_banned, 403). Yritä uudelleen.');
    expect(backendErrorMessage({})).toBe('Toiminto epäonnistui. Yritä uudelleen.');
  });
});
