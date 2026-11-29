/**
 * API Route: Submit Guess in Multiplayer Match
 * POST /api/matches/:id/guess
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { calculateGuessScore } from "@/lib/scoring/score";
import { SubmitGuessSchema } from "@/types/multiplayer";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const guess = SubmitGuessSchema.parse(body);

    const supabase = await createClient();

    // Get user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get match and current round
    const { data: match } = await supabase
      .from("matches")
      .select(`
        *,
        room:rooms(*, map:maps(map_size_km))
      `)
      .eq("id", params.id)
      .single();

    if (!match) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }

    if (match.status !== "in_progress") {
      return NextResponse.json(
        { error: "Match is not in progress" },
        { status: 400 }
      );
    }

    // Check if player is in match
    const { data: player } = await supabase
      .from("match_players")
      .select("*")
      .eq("match_id", params.id)
      .eq("user_id", user.id)
      .single();

    if (!player) {
      return NextResponse.json(
        { error: "You are not in this match" },
        { status: 403 }
      );
    }

    if (player.is_eliminated) {
      return NextResponse.json(
        { error: "You have been eliminated" },
        { status: 403 }
      );
    }

    // Get current round
    const { data: round } = await supabase
      .from("match_rounds")
      .select("*, location:locations(*)")
      .eq("match_id", params.id)
      .eq("round_number", match.current_round_number)
      .single();

    if (!round) {
      return NextResponse.json({ error: "Round not found" }, { status: 404 });
    }

    if (round.ended_at) {
      return NextResponse.json(
        { error: "Round has already ended" },
        { status: 400 }
      );
    }

    // Check if already guessed
    const { data: existingGuess } = await supabase
      .from("match_guesses")
      .select("id")
      .eq("round_id", round.id)
      .eq("user_id", user.id)
      .single();

    if (existingGuess) {
      return NextResponse.json(
        { error: "You have already guessed this round" },
        { status: 400 }
      );
    }

    // Calculate score
    const mapSizeKm = match.room?.map?.map_size_km || 14916.862;
    const result = calculateGuessScore(
      round.location.lat,
      round.location.lng,
      guess.lat,
      guess.lng,
      mapSizeKm
    );

    // Save guess (not revealed yet)
    const { data: savedGuess, error: guessError } = await supabase
      .from("match_guesses")
      .insert({
        match_id: params.id,
        round_id: round.id,
        user_id: user.id,
        lat: guess.lat,
        lng: guess.lng,
        distance_km: result.distanceKm,
        distance_meters: result.distanceMeters,
        score: result.score,
        time_taken_ms: guess.timeTakenMs,
      })
      .select()
      .single();

    if (guessError) {
      console.error("Failed to save guess:", guessError);
      return NextResponse.json(
        { error: "Failed to save guess" },
        { status: 500 }
      );
    }

    // Update guess count
    await supabase
      .from("match_rounds")
      .update({ guess_count: round.guess_count + 1 })
      .eq("id", round.id);

    // Get total player count
    const { count: playerCount } = await supabase
      .from("match_players")
      .select("*", { count: "exact", head: true })
      .eq("match_id", params.id)
      .eq("is_eliminated", false);

    const newGuessCount = round.guess_count + 1;

    // Check if all players have guessed
    if (newGuessCount >= (playerCount || 0)) {
      // End round automatically
      await supabase.rpc("end_match_round", {
        p_match_id: params.id,
        p_round_number: match.current_round_number,
      });

      // Process duel damage if applicable
      if (match.match_type === "duel") {
        await supabase.rpc("process_duel_damage", {
          p_match_id: params.id,
          p_round_number: match.current_round_number,
        });
      }
    }

    return NextResponse.json({
      guess_id: savedGuess.id,
      score: result.score,
      distance_km: result.distanceKm,
      guess_count: newGuessCount,
      player_count: playerCount || 0,
    });
  } catch (error) {
    console.error("Error submitting guess:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request body", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
