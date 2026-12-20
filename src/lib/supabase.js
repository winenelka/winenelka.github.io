import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/**
 * Null when the keys are missing, so the UI can say "not configured" instead
 * of throwing on every call. Only the anon key belongs here: the service-role
 * key would be readable by anyone who opens the bundle.
 */
export const supabase = url && anonKey
  ? createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      global: { headers: { 'x-application-name': 'winenelka-web' } },
    })
  : null;

export const isConfigured = Boolean(supabase);

export const functionsBase = url ? `${url}/functions/v1` : '';

/** Calls an Edge Function with the current session's access token. */
export async function callFunction(name, body) {
  if (!supabase) throw new Error('SUPABASE_NOT_CONFIGURED');
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(`${functionsBase}/${name}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
    },
    body: JSON.stringify(body ?? {}),
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(payload.error || `function_failed_${res.status}`);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }
  return payload;
}
