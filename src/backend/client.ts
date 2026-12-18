import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { APP_ID } from '../app-id.ts';
import type { SupabaseConfig } from './config-check.ts';

/** Session key in localStorage; starts with the app id because all viggum.github.io apps share the origin (TS-07). */
export const AUTH_STORAGE_KEY = `${APP_ID}:auth`;

export function createBackend(config: SupabaseConfig): SupabaseClient {
  return createClient(config.origin, config.publishableKey, {
    auth: {
      storageKey: AUTH_STORAGE_KEY,
      persistSession: true, // VR-02: stays signed in between uses
      autoRefreshToken: true,
      // Email and password only: no links that carry a session, and the # is the app's router.
      detectSessionInUrl: false,
    },
  });
}
