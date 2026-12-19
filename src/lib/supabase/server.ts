import { createClient } from '@supabase/supabase-js';

function resolvePublicSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error('Supabase server configuration missing. Check .env.local or Vercel env vars.');
  }
  return { url, key, hasServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY) };
}

/**
 * Server-only Supabase client. Uses SUPABASE_SERVICE_ROLE_KEY when present on the server,
 * falling back to the read-only publishable key for public RLS-allowed queries.
 */
export function createServerSupabaseClient() {
  const { url, key } = resolvePublicSupabaseConfig();
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function createServiceRoleSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return null;
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
