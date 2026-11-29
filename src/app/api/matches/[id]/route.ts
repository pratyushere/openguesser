/**
 * API Route: Get Match State
 * GET /api/matches/:id
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = await createClient();

    // Get user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get match
    const { data: match } = await supabase
      .from("matches")
      .select("*")
      .eq("id", params.id)
      .single();

    if (!match) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }

    // Get players with profiles
    const { data: players } = await supabase
      .from("match_players")
      .select(`
        *,
        profile:profiles(username, avatar_url)
      `)
      .eq("match_id", params.id)
      .order("total_score", { ascending: false });

    // Get current round
    const { data: currentRound } = await supabase
      .from("match_rounds")
      .select("*, location:locations(*)")
      .eq("match_id", params.id)
      .eq("round_number", match.current_round_number)
      .single();

    // Get user's guess for current round (if any)
    let myGuess = null;
    if (currentRound) {
      const { data: guess } = await supabase
        .from("match_guesses")
        .select("*")
        .eq("round_id", currentRound.id)
        .eq("user_id", user.id)
        .single();

      myGuess = guess;
    }

    // Get all rounds
    const { data: rounds } = await supabase
      .from("match_rounds")
      .select("*")
      .eq("match_id", params.id)
      .order("round_number", { ascending: true });

    return NextResponse.json({
      match,
      players: players || [],
      current_round: currentRound,
      my_guess: myGuess,
      rounds: rounds || [],
    });
  } catch (error) {
    console.error("Error fetching match:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
