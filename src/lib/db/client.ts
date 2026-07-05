// ============================================================
// SMRIJAAL AI — Supabase Client
// ============================================================
import { createClient } from "@supabase/supabase-js";

// Safe getters for environment variables to avoid build-time crashes
const getSupabaseUrl = () => process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
const getSupabaseAnonKey = () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-key";
const getSupabaseServiceKey = () => process.env.SUPABASE_SERVICE_ROLE_KEY;

// Client-side Supabase client (uses anon key)
export const supabase = createClient(getSupabaseUrl(), getSupabaseAnonKey());

// Server-side Supabase client (uses service role key for full access)
export function getServerSupabase() {
  const serviceKey = getSupabaseServiceKey();
  if (!serviceKey) {
    console.warn("SUPABASE_SERVICE_ROLE_KEY not set, using anon key for server operations");
    return supabase;
  }
  return createClient(getSupabaseUrl(), serviceKey);
}
