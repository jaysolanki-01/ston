import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/**
 * True when both Supabase variables are set. Without them the app keeps running exactly as before,
 * on browser localStorage, so nothing breaks until you opt in.
 */
export const isSupabaseEnabled = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = isSupabaseEnabled
  ? createClient(url!, anonKey!, { auth: { persistSession: true, autoRefreshToken: true } })
  : null;

/** For code paths that only run when isSupabaseEnabled is true. */
export const sb = (): SupabaseClient => {
  if (!supabase) throw new Error('Supabase is not configured.');
  return supabase;
};
