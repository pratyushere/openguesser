/**
 * API Route: Get game state
 * GET /api/games/:id
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MOCK_LOCATIONS, USE_MOCK_DATA } from "@/lib/mock-data";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    // MOCK MODE: Return mock game data
    if (USE_MOCK_DATA && id.startsWith('mock-')) {
      const roundsCount = 5;
      const selectedLocations = MOCK_LOCATIONS.slice(0, roundsCount);
      
      return NextResponse.json({
        gameId: id,
        status: 'in_progress',
        currentRound: 1,
        totalScore: 0,
        settings: {
          rounds: roundsCount,
          timeLimit: 0,
          movementAllowed: true,
          panAllowed: true,
          zoomAllowed: true,
        },
        rounds: selectedLocations.map((loc, index) => ({
          roundNumber: index + 1,
          locationId: loc.id,
          mapillaryImageId: loc.mapillary_image_id,
          startedAt: index === 0 ? new Date().toISOString() : null,
          guess: null,
          actualLocation: null, // Hidden until guess
        })),
        createdAt: new Date().toISOString(),
        completedAt: null,
        mockMode: true,
      });
    }

    const supabase = await createClient();

    // Fetch game
    const { data: game, error: gameError } = await supabase
      .from("games")
      .select("*")
      .eq("id", id)
      .single();

    if (gameError || !game) {
      return NextResponse.json({ error: "Game not found" }, { status: 404 });
    }

    // Fetch rounds with locations and guesses
    const { data: rounds, error: roundsError } = await supabase
      .from("rounds")
      .select(
        `
        *,
        location:locations!inner(*),
        guesses(*)
      `
      )
      .eq("game_id", id)
      .order("round_number", { ascending: true });

    if (roundsError) {
      console.error("Failed to fetch rounds:", roundsError);
      return NextResponse.json({ error: "Failed to fetch rounds" }, { status: 500 });
    }

    // Build response
    const roundsWithResults = rounds?.map((round) => {
      const guess = round.guesses?.[0];

      return {
        roundNumber: round.round_number,
        locationId: round.location_id,
        mapillaryImageId: round.location.mapillary_image_id,
        startedAt: round.started_at,
        guess: guess
          ? {
              lat: guess.lat,
              lng: guess.lng,
              distanceKm: guess.distance_km,
              score: guess.score,
              timeTakenMs: guess.time_taken_ms,
            }
          : null,
        actualLocation: guess
          ? {
              lat: round.location.lat,
              lng: round.location.lng,
              countryCode: round.location.country_code,
            }
          : null, // Only reveal after guess
      };
    });

    return NextResponse.json({
      gameId: game.id,
      status: game.status,
      currentRound: game.current_round,
      totalScore: game.total_score,
      settings: game.settings,
      rounds: roundsWithResults,
      createdAt: game.created_at,
      completedAt: game.completed_at,
    });
  } catch (error) {
    console.error("Error fetching game:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
