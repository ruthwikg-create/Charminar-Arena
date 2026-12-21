import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getServerEnv, publicEnv, isSupabaseConfigured } from "@/lib/env";

let serviceClient: SupabaseClient | null = null;
let anonClient: SupabaseClient | null = null;

/**
 * Server-only Supabase client using SUPABASE_SERVICE_ROLE_KEY.
 * MUST ONLY be called after verifying authentication, role, and ownership in
 * server components, server actions, or API route handlers.
 */
export function getServiceSupabase(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error("Service Supabase client cannot be used in browser code.");
  }
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase environment variables are not configured.");
  }
  if (!serviceClient) {
    const serverEnv = getServerEnv();
    serviceClient = createClient(
      publicEnv.NEXT_PUBLIC_SUPABASE_URL,
      serverEnv.SUPABASE_SERVICE_ROLE_KEY,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      },
    );
  }
  return serviceClient;
}

/** Public anon client (strictly bound by PostgreSQL RLS policies). */
export function getAnonSupabase(): SupabaseClient {
  if (!publicEnv.NEXT_PUBLIC_SUPABASE_URL || !publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    throw new Error("Public Supabase environment variables are not configured.");
  }
  if (!anonClient) {
    anonClient = createClient(
      publicEnv.NEXT_PUBLIC_SUPABASE_URL,
      publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      },
    );
  }
  return anonClient;
}
