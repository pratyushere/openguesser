/**
 * API Route: Generate challenge link
 * POST /api/challenges/generate
 * 
 * Creates a shareable challenge code with specific locations and settings
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateChallengeCode } from "@/lib/challenge/generator";
import { GameSettingsSchema } from "@/types/game";
import { z } from "zod";

const GenerateChallengeSchema = z.object({
  gameId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { gameId } = GenerateChallengeSchema.parse(body);

    const supabase = await createClient();

    // Get user (optional)
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // 1. Fetch completed game
    const { data: game, error: gameError } = await supabase
      .from("games")
      .select("*, rounds(location_id)")
      .eq("id", gameId)
      .eq("status", "completed")
      .single();

    if (gameError || !game) {
      return NextResponse.json(
        { error: "Game not found or not completed" },
        { status: 404 }
      );
    }

    // 2. Extract location IDs
    const locationIds = game.rounds.map((r: any) => r.location_id);

    if (locationIds.length === 0) {
      return NextResponse.json({ error: "No rounds in game" }, { status: 400 });
    }

    // 3. Generate unique code
    let code = generateChallengeCode();
    let attempts = 0;

    while (attempts < 10) {
      const { data: existing } = await supabase
        .from("challenge_links")
        .select("code")
        .eq("code", code)
        .single();

      if (!existing) break;

      code = generateChallengeCode();
      attempts++;
    }

    if (attempts >= 10) {
      return NextResponse.json(
        { error: "Failed to generate unique code" },
        { status: 500 }
      );
    }

    // 4. Save challenge link
    const { error: insertError } = await supabase.from("challenge_links").insert({
      code,
      creator_id: user?.id || null,
      game_settings: game.settings,
      location_ids: locationIds,
    });

    if (insertError) {
      console.error("Failed to create challenge link:", insertError);
      return NextResponse.json(
        { error: "Failed to create challenge link" },
        { status: 500 }
      );
    }

    // 5. Update game with challenge code
    await supabase
      .from("games")
      .update({ challenge_link_code: code })
      .eq("id", gameId);

    return NextResponse.json({
      code,
      url: `${process.env.NEXT_PUBLIC_APP_URL}/challenge/${code}`,
    });
  } catch (error) {
    console.error("Error generating challenge:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
