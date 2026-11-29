/**
 * API Route: Migrate guest games to user account
 * POST /api/auth/migrate-guest
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const MigrateSchema = z.object({
  guestToken: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { guestToken } = MigrateSchema.parse(body);

    const supabase = await createClient();

    // Get current user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Call migration function
    const { data: migratedCount, error } = await supabase.rpc("migrate_guest_games", {
      p_guest_session_token: guestToken,
      p_user_id: user.id,
    });

    if (error) {
      console.error("Failed to migrate guest games:", error);
      return NextResponse.json(
        { error: "Failed to migrate games" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      migratedCount: migratedCount || 0,
    });
  } catch (error) {
    console.error("Error in migrate-guest:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
