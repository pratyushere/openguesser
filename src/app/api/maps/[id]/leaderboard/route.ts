/**
 * API Route: Map Leaderboard
 * GET /api/maps/:id/leaderboard - Get top scores for a map
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100);

    const supabase = await createClient();

    // Fetch leaderboard from view
    const { data: leaderboard, error } = await supabase
      .from("map_leaderboard")
      .select("*")
      .eq("map_id", params.id)
      .order("rank", { ascending: true })
      .limit(limit);

    if (error) {
      console.error("Failed to fetch leaderboard:", error);
      return NextResponse.json(
        { error: "Failed to fetch leaderboard" },
        { status: 500 }
      );
    }

    return NextResponse.json(leaderboard || []);
  } catch (error) {
    console.error("Error fetching leaderboard:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
