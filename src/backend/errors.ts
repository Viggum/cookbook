/**
 * Finnish messages for Supabase errors (VR-19). Takes only the fields every
 * Supabase error has, so it is a pure function that tests can call directly.
 */

export interface BackendErrorLike {
  name?: string;
  code?: string;
  status?: number;
}

export const MESSAGES = {
  invalidCredentials: 'Väärä sähköposti tai salasana.',
  rateLimited: 'Liian monta yritystä. Odota hetki ja yritä uudelleen.',
  unreachable:
    'Palvelu ei vastaa. Tarkista verkkoyhteys ja yritä uudelleen. Jos vika jatkuu, Supabase-projekti voi olla pysähtynyt käyttämättömyyden vuoksi, ja se herätetään hallintapaneelista.',
  sessionExpired: 'Istunto on vanhentunut. Kirjaudu uudelleen.',
  configMissing: 'Sovellusta ei ole vielä yhdistetty Supabaseen: projektin osoite ja julkinen avain puuttuvat asetuksista.',
} as const;

export function backendErrorMessage(error: BackendErrorLike): string {
  if (error.code === 'invalid_credentials') return MESSAGES.invalidCredentials;
  if (error.code?.startsWith('over_') || error.status === 429) return MESSAGES.rateLimited;
  if (error.code === 'session_expired' || error.code === 'refresh_token_not_found' || error.code === 'session_not_found') {
    return MESSAGES.sessionExpired;
  }
  // No response (status 0) or a server/gateway error, e.g. a paused project.
  if (error.name === 'AuthRetryableFetchError' || error.status === 0 || (error.status ?? 0) >= 500) {
    return MESSAGES.unreachable;
  }
  const detail = [error.code, error.status].filter((part) => part !== undefined && part !== '').join(', ');
  return `Toiminto epäonnistui${detail ? ` (${detail})` : ''}. Yritä uudelleen.`;
}
