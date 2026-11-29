/**
 * API Route: Create user profile (onboarding)
 * POST /api/profiles
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { validateUsername } from "@/lib/auth/auth-helpers";
import { z } from "zod";

const CreateProfileSchema = z.object({
  username: z.string().min(3).max(20),
  displayName: z.string().max(50).optional(),
  avatarUrl: z.string().url().optional(),
  pinStyle: z
    .object({
      color: z.string(),
      icon: z.enum(["default", "circle", "star", "flag"]),
    })
    .optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const data = CreateProfileSchema.parse(body);

    const supabase = await createClient();

    // Get current user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Validate username
    const validation = validateUsername(data.username);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    // Check if username is taken
    const { data: existing } = await supabase
      .from("profiles")
      .select("id")
      .eq("username", data.username)
      .single();

    if (existing) {
      return NextResponse.json({ error: "Username already taken" }, { status: 400 });
    }

    // Create profile
    const { error: insertError } = await supabase.from("profiles").insert({
      id: user.id,
      username: data.username,
      display_name: data.displayName,
      avatar_url: data.avatarUrl,
      pin_style: data.pinStyle || { color: "#22c55e", icon: "default" },
    });

    if (insertError) {
      console.error("Failed to create profile:", insertError);
      return NextResponse.json(
        { error: "Failed to create profile" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error creating profile:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
