import { createBrowserClient } from "@supabase/ssr";

/**
 * Create a Supabase client for Client Components
 * Uses anon key with RLS policies
 * Automatically handles auth state and sessions
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

// Export type helper for client usage
export type SupabaseClient = ReturnType<typeof createClient>;
