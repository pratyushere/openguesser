/**
 * Auth helper functions for client and server
 */

import { createClient as createBrowserClient } from "@/lib/supabase/client";
import { createClient as createServerClient } from "@/lib/supabase/server";

/**
 * Sign in with magic link (email)
 */
export async function signInWithMagicLink(email: string) {
  const supabase = createBrowserClient();

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${window.location.origin}/auth/callback`,
    },
  });

  if (error) {
    throw error;
  }

  return { success: true };
}

/**
 * Sign in with Google OAuth
 */
export async function signInWithGoogle() {
  const supabase = createBrowserClient();

  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
    },
  });

  if (error) {
    throw error;
  }
}

/**
 * Sign out
 */
export async function signOut() {
  const supabase = createBrowserClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw error;
  }
}

/**
 * Get current user (server-side)
 */
export async function getCurrentUser() {
  const supabase = await createServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return user;
}

/**
 * Get current user profile (server-side)
 */
export async function getCurrentProfile() {
  const supabase = await createServerClient();
  const user = await getCurrentUser();

  if (!user) {
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return profile;
}

/**
 * Check if username is available
 */
export async function isUsernameAvailable(username: string): Promise<boolean> {
  const supabase = createBrowserClient();

  const { data } = await supabase
    .from("profiles")
    .select("id")
    .eq("username", username)
    .single();

  return !data;
}

/**
 * Validate username format
 */
export function validateUsername(username: string): {
  valid: boolean;
  error?: string;
} {
  if (username.length < 3) {
    return { valid: false, error: "Username must be at least 3 characters" };
  }

  if (username.length > 20) {
    return { valid: false, error: "Username must be at most 20 characters" };
  }

  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    return {
      valid: false,
      error: "Username can only contain letters, numbers, and underscores",
    };
  }

  if (/^\d/.test(username)) {
    return { valid: false, error: "Username cannot start with a number" };
  }

  return { valid: true };
}

/**
 * Create guest session token
 */
export function getOrCreateGuestToken(): string {
  const storageKey = "guest_session_token";

  // Check if already exists
  let token = localStorage.getItem(storageKey);

  if (!token) {
    // Generate new UUID
    token = crypto.randomUUID();
    localStorage.setItem(storageKey, token);
  }

  return token;
}

/**
 * Clear guest session (after migration)
 */
export function clearGuestSession() {
  localStorage.removeItem("guest_session_token");
}

/**
 * Migrate guest games to user account
 */
export async function migrateGuestGames(userId: string): Promise<number> {
  const guestToken = localStorage.getItem("guest_session_token");

  if (!guestToken) {
    return 0;
  }

  const supabase = createBrowserClient();

  // Call migration function
  const { data, error } = await supabase.rpc("migrate_guest_games", {
    p_guest_session_token: guestToken,
    p_user_id: userId,
  });

  if (error) {
    console.error("Failed to migrate guest games:", error);
    return 0;
  }

  // Clear guest token after successful migration
  clearGuestSession();

  return data as number;
}
