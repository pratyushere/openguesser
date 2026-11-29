/**
 * API Route: Submit guess for a round
 * POST /api/games/:id/rounds/:roundNumber/guess
 * 
 * CRITICAL: All scoring happens here on the server.
 * Client never computes scores.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { calculateGuessScore, isValidGuess } from "@/lib/scoring/score";
import { getCountryCode } from "@/lib/geo";
import { MOCK_LOCATIONS, USE_MOCK_DATA } from "@/lib/mock-data";
import { z } from "zod";

const GuessSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  timeTakenMs: z.number().int().min(0),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; roundNumber: string }> }
) {
  try {
    const { id, roundNumber: roundNumberStr } = await params;
    const body = await request.json();
    const guess = GuessSchema.parse(body);
    const roundNumber = parseInt(roundNumberStr, 10);

    if (!isValidGuess(guess.lat, guess.lng)) {
      return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
    }

    // MOCK MODE: Calculate score from mock data
    if (USE_MOCK_DATA && id.startsWith('mock-')) {
      const location = MOCK_LOCATIONS[roundNumber - 1];
      if (!location) {
        return NextResponse.json({ error: "Round not found" }, { status: 404 });
      }

      const result = calculateGuessScore(
        location.lat,
        location.lng,
        guess.lat,
        guess.lng,
        14916.862 // World map size
      );

      const totalRounds = Math.min(5, MOCK_LOCATIONS.length);
      const isLastRound = roundNumber >= totalRounds;

      return NextResponse.json({
        result: {
          distanceMeters: result.distanceMeters,
          distanceKm: result.distanceKm,
          score: result.score,
          correctCountry: false,
          actualLocation: {
            lat: location.lat,
            lng: location.lng,
            countryCode: location.country_code,
          },
        },
        gameState: {
          currentRound: isLastRound ? roundNumber : roundNumber + 1,
          totalScore: result.score, // In mock mode we don't track cumulative
          isComplete: isLastRound,
        },
        nextRound: isLastRound
          ? null
          : {
              roundNumber: roundNumber + 1,
              mapillaryImageId: MOCK_LOCATIONS[roundNumber]?.mapillary_image_id,
            },
        mockMode: true,
      });
    }

    const supabase = await createClient();

    // Get user ID (optional)
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // 1. Fetch game and round
    const { data: game, error: gameError } = await supabase
      .from("games")
      .select("*, map:maps(*)")
      .eq("id", id)
      .single();

    if (gameError || !game) {
      return NextResponse.json({ error: "Game not found" }, { status: 404 });
    }

    if (game.status !== "in_progress") {
      return NextResponse.json({ error: "Game is not in progress" }, { status: 400 });
    }

    if (game.current_round !== roundNumber) {
      return NextResponse.json(
        { error: `Current round is ${game.current_round}, not ${roundNumber}` },
        { status: 400 }
      );
    }

    // 2. Fetch round with location
    const { data: round, error: roundError } = await supabase
      .from("rounds")
      .select("*, location:locations(*)")
      .eq("game_id", id)
      .eq("round_number", roundNumber)
      .single();

    if (roundError || !round) {
      return NextResponse.json({ error: "Round not found" }, { status: 404 });
    }

    // Check if already guessed
    const { data: existingGuess } = await supabase
      .from("guesses")
      .select("id")
      .eq("round_id", round.id)
      .single();

    if (existingGuess) {
      return NextResponse.json({ error: "Round already completed" }, { status: 400 });
    }

    // 3. Calculate score (SERVER-SIDE ONLY!)
    const mapSizeKm = game.map?.bounds
      ? calculateMapSizeFromBounds(game.map.bounds)
      : 14916.862; // World map default

    const result = calculateGuessScore(
      round.location.lat,
      round.location.lng,
      guess.lat,
      guess.lng,
      mapSizeKm
    );

    // 4. Determine if guess is in correct country
    let correctCountry = false;
    try {
      const guessCountry = await getCountryCode({ lat: guess.lat, lng: guess.lng });
      correctCountry = guessCountry === round.location.country_code;
    } catch {
      // Country detection failed, ignore
    }

    // 5. Save guess
    const { error: guessError } = await supabase.from("guesses").insert({
      round_id: round.id,
      user_id: user?.id || null,
      lat: guess.lat,
      lng: guess.lng,
      distance_km: result.distanceKm,
      score: result.score,
      time_taken_ms: guess.timeTakenMs,
    });

    if (guessError) {
      console.error("Failed to save guess:", guessError);
      return NextResponse.json({ error: "Failed to save guess" }, { status: 500 });
    }

    // 6. Update game state
    const settings = game.settings as any;
    const totalRounds = settings?.rounds || 5;
    const isLastRound = roundNumber >= totalRounds;

    const { error: updateError } = await supabase
      .from("games")
      .update({
        current_round: isLastRound ? roundNumber : roundNumber + 1,
        total_score: (game.total_score || 0) + result.score,
        status: isLastRound ? "completed" : "in_progress",
        completed_at: isLastRound ? new Date().toISOString() : null,
      })
      .eq("id", id);

    if (updateError) {
      console.error("Failed to update game:", updateError);
    }

    // 7. If not last round, start next round timer
    if (!isLastRound) {
      await supabase
        .from("rounds")
        .update({ started_at: new Date().toISOString() })
        .eq("game_id", id)
        .eq("round_number", roundNumber + 1);
    }

    // 8. Return result
    return NextResponse.json({
      result: {
        distanceMeters: result.distanceMeters,
        distanceKm: result.distanceKm,
        score: result.score,
        correctCountry,
        actualLocation: {
          lat: round.location.lat,
          lng: round.location.lng,
          countryCode: round.location.country_code,
        },
      },
      gameState: {
        currentRound: isLastRound ? roundNumber : roundNumber + 1,
        totalScore: (game.total_score || 0) + result.score,
        isComplete: isLastRound,
      },
      nextRound: isLastRound
        ? null
        : {
            roundNumber: roundNumber + 1,
            // Fetch next round's image ID
          },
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

/**
 * Calculate map size from bounds
 */
function calculateMapSizeFromBounds(bounds: any): number {
  if (!bounds || typeof bounds !== "object") {
    return 14916.862;
  }

  const latDelta = bounds.maxLat - bounds.minLat;
  const lngDelta = bounds.maxLng - bounds.minLng;
  const centerLat = (bounds.minLat + bounds.maxLat) / 2;

  const latDistance = latDelta * 111;
  const lngDistance = lngDelta * 111 * Math.cos((centerLat * Math.PI) / 180);

  return Math.sqrt(latDistance ** 2 + lngDistance ** 2);
}
