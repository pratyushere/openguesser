/**
 * Auth callback route for OAuth and magic links
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = requestUrl.searchParams.get("next") || "/";

  if (code) {
    const supabase = await createClient();

    // Exchange code for session
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      // Check if user has profile
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("id")
          .eq("id", user.id)
          .single();

        // Redirect to onboarding if no profile
        if (!profile) {
          return NextResponse.redirect(new URL("/onboarding", request.url));
        }
      }

      // Success - redirect to next page
      return NextResponse.redirect(new URL(next, request.url));
    }
  }

  // Error - redirect to error page
  return NextResponse.redirect(new URL("/auth/error", request.url));
}
