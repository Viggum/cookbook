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
  imageTooLarge: 'Kuva on liian suuri tallennettavaksi. Kokeile toista kuvaa.',
  forbidden: 'Tunnuksellasi ei ole oikeutta reseptikirjaan. Kirjaudu ulos ja sisään uudelleen; jos vika jatkuu, tunnusta ei ole lisätty jäseneksi.',
} as const;

export function backendErrorMessage(error: BackendErrorLike): string {
  if (error.code === 'invalid_credentials') return MESSAGES.invalidCredentials;
  if (error.code?.startsWith('over_') || error.status === 429) return MESSAGES.rateLimited;
  if (
    error.code === 'session_expired' ||
    error.code === 'refresh_token_not_found' ||
    error.code === 'session_not_found' ||
    error.code === 'PGRST301' || // database: JWT expired
    error.status === 401
  ) {
    return MESSAGES.sessionExpired;
  }
  // Database rules said no (RLS or missing grant): the user is not in members.
  if (error.code === '42501') return MESSAGES.forbidden;
  if (error.code === 'image_too_large') return MESSAGES.imageTooLarge;
  // No response (status 0) or a server/gateway error, e.g. a paused project.
  if (error.name === 'AuthRetryableFetchError' || error.status === 0 || (error.status ?? 0) >= 500) {
    return MESSAGES.unreachable;
  }
  const detail = [error.code, error.status].filter((part) => part !== undefined && part !== '').join(', ');
  return `Toiminto epäonnistui${detail ? ` (${detail})` : ''}. Yritä uudelleen.`;
}
