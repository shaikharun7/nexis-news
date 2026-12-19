import { createClient } from '@supabase/supabase-js';

/**
 * Public read-only browser Supabase client using the publishable key.
 * All Nexis News tables enforce strict RLS: public SELECT only, zero secrets exposed.
 */
export function createBrowserSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.');
  }
  return createClient(url, key);
}
