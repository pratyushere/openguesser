/**
 * API Route: Get today's daily challenge
 * GET /api/daily-challenge
 * 
 * Returns the same 5 locations for all users on a given UTC date
 * Uses seeded RNG for deterministic location selection
 */

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  getTodaysDailyChallengeCode,
  SeededRandom,
} from "@/lib/challenge/generator";

export async function GET() {
  try {
    const today = new Date();
    const dateStr = today.toISOString().split("T")[0]; // YYYY-MM-DD
    const challengeCode = getTodaysDailyChallengeCode();

    const supabase = await createClient();

    // 1. Check if today's challenge exists
    const { data: existing } = await supabase
      .from("daily_challenges")
      .select("*")
      .eq("date", dateStr)
      .single();

    if (existing) {
      // Challenge already generated, fetch locations
      const { data: locations } = await supabase
        .from("locations")
        .select("id, mapillary_image_id")
        .in("id", existing.location_ids);

      // Fetch leaderboard
      const { data: leaderboard } = await supabase
        .from("challenge_leaderboard")
        .select("*, user:profiles(username)")
        .eq("challenge_code", challengeCode)
        .order("score", { ascending: false })
        .order("time_taken_ms", { ascending: true })
        .limit(100);

      return NextResponse.json({
        date: dateStr,
        code: challengeCode,
        locations: locations?.map((loc: any) => ({
          id: loc.id,
          mapillaryImageId: loc.mapillary_image_id,
        })),
        playCount: existing.play_count,
        leaderboard: (leaderboard || []).map((entry: any, index: number) => ({
          rank: index + 1,
          username: entry.user?.username || "Anonymous",
          score: entry.score,
          timeTakenMs: entry.time_taken_ms,
          createdAt: entry.created_at,
        })),
      });
    }

    // 2. Generate new daily challenge
    // Use date as seed for deterministic selection
    const seed = `${dateStr}-openguessr-daily`;
    const rng = new SeededRandom(seed);

    // Fetch all locations
    const { data: allLocations, error: locationsError } = await supabase
      .from("locations")
      .select("id, mapillary_image_id")
      .order("quality_score", { ascending: false })
      .limit(1000); // Get top 1000 quality locations

    if (locationsError || !allLocations || allLocations.length < 5) {
      return NextResponse.json(
        { error: "Not enough locations for daily challenge" },
        { status: 500 }
      );
    }

    // Shuffle with seeded RNG and pick 5
    const shuffled = rng.shuffle(allLocations);
    const selectedLocations = shuffled.slice(0, 5);
    const locationIds = selectedLocations.map((loc: any) => loc.id);

    // 3. Save daily challenge
    const { error: insertError } = await supabase.from("daily_challenges").insert({
      date: dateStr,
      location_ids: locationIds,
      seed,
    });

    if (insertError) {
      console.error("Failed to create daily challenge:", insertError);
      return NextResponse.json(
        { error: "Failed to create daily challenge" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      date: dateStr,
      code: challengeCode,
      locations: selectedLocations.map((loc: any) => ({
        id: loc.id,
        mapillaryImageId: loc.mapillary_image_id,
      })),
      playCount: 0,
      leaderboard: [],
    });
  } catch (error) {
    console.error("Error fetching daily challenge:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
