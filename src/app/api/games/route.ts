/**
 * API Route: Create a new game
 * POST /api/games
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MOCK_LOCATIONS, USE_MOCK_DATA } from "@/lib/mock-data";
import { z } from "zod";

const CreateGameSchema = z.object({
  mapId: z.string().uuid().optional(),
  roundsCount: z.number().int().min(1).max(20).default(5),
  timeLimit: z.number().int().min(0).max(600).default(0), // seconds, 0 = no limit
  movementAllowed: z.boolean().default(true),
  panAllowed: z.boolean().default(true),
  zoomAllowed: z.boolean().default(true),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const params = CreateGameSchema.parse(body);

    // MOCK MODE: Return mock game when database not configured
    if (USE_MOCK_DATA) {
      const gameId = `mock-${Date.now()}`;
      const selectedLocations = MOCK_LOCATIONS.slice(0, Math.min(params.roundsCount, MOCK_LOCATIONS.length));
      
      return NextResponse.json({
        gameId,
        roundsCount: selectedLocations.length,
        currentRound: 1,
        mapillaryImageId: selectedLocations[0].mapillary_image_id,
        settings: {
          rounds: params.roundsCount,
          timeLimit: params.timeLimit,
          movementAllowed: params.movementAllowed,
          panAllowed: params.panAllowed,
          zoomAllowed: params.zoomAllowed,
        },
        mockMode: true,
      });
    }

    const supabase = await createClient();

    // Get user ID (optional - supports anonymous play)
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // 1. Determine which map to use
    const mapId = params.mapId || "a0000000-0000-0000-0000-000000000001"; // Default World map
    
    let selectedLocations: any[];
    
    // If custom map, use map_locations
    if (params.mapId) {
      const { data: mapLocations, error: mapLocError } = await supabase
        .from("map_locations")
        .select("location:locations(id, mapillary_image_id)")
        .eq("map_id", params.mapId)
        .order("order_index", { ascending: true })
        .limit(params.roundsCount);

      if (mapLocError || !mapLocations || mapLocations.length < params.roundsCount) {
        return NextResponse.json(
          { error: "Not enough locations in this map" },
          { status: 400 }
        );
      }

      selectedLocations = mapLocations.map(ml => ml.location);
      
      // Increment play count
      await supabase
        .from("maps")
        .update({ play_count: supabase.rpc("increment", { table_name: "maps", row_id: params.mapId, column_name: "play_count" }) })
        .eq("id", params.mapId);
    } else {
      // Use world pool
      const { data: locations, error: locationsError } = await supabase
        .from("locations")
        .select("id, mapillary_image_id")
        .order("quality_score", { ascending: false })
        .limit(params.roundsCount * 10);

      if (locationsError) {
        console.error("Failed to fetch locations:", locationsError);
        return NextResponse.json(
          { error: "Failed to fetch locations", details: locationsError.message },
          { status: 500 }
        );
      }

      if (!locations || locations.length < params.roundsCount) {
        console.error(`Not enough locations: found ${locations?.length || 0}, need ${params.roundsCount}`);
        return NextResponse.json(
          { error: `Not enough locations available. Found ${locations?.length || 0}, need ${params.roundsCount}` },
          { status: 400 }
        );
      }

      // Shuffle and select
      const shuffled = locations.sort(() => Math.random() - 0.5);
      selectedLocations = shuffled.slice(0, params.roundsCount);
    }

    // 2. Create game
    const { data: game, error: gameError } = await supabase
      .from("games")
      .insert({
        user_id: user?.id || null,
        map_id: mapId,
        mode: "classic",
        settings: {
          rounds: params.roundsCount,
          timeLimit: params.timeLimit,
          movementAllowed: params.movementAllowed,
          panAllowed: params.panAllowed,
          zoomAllowed: params.zoomAllowed,
        },
        status: "in_progress",
        current_round: 1,
      })
      .select()
      .single();

    if (gameError || !game) {
      console.error("Failed to create game:", gameError);
      return NextResponse.json({ error: "Failed to create game" }, { status: 500 });
    }

    // 3. Create rounds
    const roundsData = selectedLocations.map((loc, index) => {
      const roundData: any = {
        game_id: game.id,
        round_number: index + 1,
        location_id: loc.id,
      };
      
      // Only set started_at for first round, let others use DEFAULT NOW()
      if (index === 0) {
        roundData.started_at = new Date().toISOString();
      }
      
      return roundData;
    });

    const { error: roundsError } = await supabase.from("rounds").insert(roundsData);

    if (roundsError) {
      console.error("Failed to create rounds:", roundsError);
      // Clean up game
      await supabase.from("games").delete().eq("id", game.id);
      return NextResponse.json({ error: "Failed to create rounds" }, { status: 500 });
    }

    // 4. Return game info with first round
    return NextResponse.json({
      gameId: game.id,
      roundsCount: params.roundsCount,
      currentRound: 1,
      mapillaryImageId: selectedLocations[0].mapillary_image_id,
      settings: game.settings,
    });
  } catch (error) {
    console.error("Error creating game:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request body", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
