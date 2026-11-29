/**
 * API Route: Get challenge by code
 * GET /api/challenges/:code
 * 
 * Returns challenge settings and locations (identical for all players)
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isValidChallengeCode } from "@/lib/challenge/generator";

export async function GET(
  request: NextRequest,
  { params }: { params: { code: string } }
) {
  try {
    const code = params.code.toUpperCase();

    if (!isValidChallengeCode(code)) {
      return NextResponse.json({ error: "Invalid challenge code" }, { status: 400 });
    }

    const supabase = await createClient();

    // Fetch challenge
    const { data: challenge, error } = await supabase
      .from("challenge_links")
      .select("*, locations:location_ids")
      .eq("code", code)
      .single();

    if (error || !challenge) {
      return NextResponse.json({ error: "Challenge not found" }, { status: 404 });
    }

    // Increment play count
    await supabase
      .from("challenge_links")
      .update({ play_count: (challenge.play_count || 0) + 1 })
      .eq("code", code);

    // Fetch location details (only Mapillary image IDs, not coordinates!)
    const { data: locations } = await supabase
      .from("locations")
      .select("id, mapillary_image_id")
      .in("id", challenge.location_ids);

    if (!locations || locations.length === 0) {
      return NextResponse.json(
        { error: "Challenge locations not found" },
        { status: 404 }
      );
    }

    // Fetch leaderboard
    const { data: leaderboard } = await supabase
      .from("challenge_leaderboard")
      .select("*, user:profiles(username)")
      .eq("challenge_code", code)
      .order("score", { ascending: false })
      .order("time_taken_ms", { ascending: true })
      .limit(100);

    return NextResponse.json({
      code,
      settings: challenge.game_settings,
      locations: locations.map((loc: any) => ({
        id: loc.id,
        mapillaryImageId: loc.mapillary_image_id,
      })),
      playCount: challenge.play_count,
      createdAt: challenge.created_at,
      leaderboard: (leaderboard || []).map((entry: any, index: number) => ({
        rank: index + 1,
        username: entry.user?.username || "Anonymous",
        score: entry.score,
        timeTakenMs: entry.time_taken_ms,
        createdAt: entry.created_at,
      })),
    });
  } catch (error) {
    console.error("Error fetching challenge:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
