/**
 * API Route: Start Match from Room
 * POST /api/matches/start
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const StartMatchSchema = z.object({
  roomCode: z.string().length(6),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { roomCode } = StartMatchSchema.parse(body);

    const supabase = await createClient();

    // Get user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get room
    const { data: room } = await supabase
      .from("rooms")
      .select("*, map:maps(id, map_size_km)")
      .eq("code", roomCode.toUpperCase())
      .single();

    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    // Check if user is host
    if (room.host_id !== user.id) {
      return NextResponse.json(
        { error: "Only the host can start the match" },
        { status: 403 }
      );
    }

    // Check if enough players are ready
    const { data: players } = await supabase
      .from("room_players")
      .select("*")
      .eq("room_id", room.id);

    if (!players || players.length < 2) {
      return NextResponse.json(
        { error: "Need at least 2 players to start" },
        { status: 400 }
      );
    }

    const readyCount = players.filter((p) => p.is_ready).length;
    if (readyCount < 2) {
      return NextResponse.json(
        { error: "Need at least 2 ready players" },
        { status: 400 }
      );
    }

    // Create match from room
    const { data: matchId, error: createError } = await supabase.rpc(
      "create_match_from_room",
      { p_room_id: room.id }
    );

    if (createError || !matchId) {
      console.error("Failed to create match:", createError);
      return NextResponse.json(
        { error: "Failed to create match" },
        { status: 500 }
      );
    }

    // Get first round location
    const { data: firstRound } = await supabase
      .from("match_rounds")
      .select("*, location:locations(*)")
      .eq("match_id", matchId)
      .eq("round_number", 1)
      .single();

    if (!firstRound) {
      return NextResponse.json(
        { error: "Failed to get first round" },
        { status: 500 }
      );
    }

    // Start first round
    const { data: roundData, error: startError } = await supabase.rpc(
      "start_match_round",
      {
        p_match_id: matchId,
        p_round_number: 1,
        p_time_limit_seconds: room.time_limit || 0,
      }
    );

    if (startError) {
      console.error("Failed to start round:", startError);
      return NextResponse.json(
        { error: "Failed to start round" },
        { status: 500 }
      );
    }

    // Get match type
    const { data: match } = await supabase
      .from("matches")
      .select("match_type")
      .eq("id", matchId)
      .single();

    return NextResponse.json({
      match_id: matchId,
      match_type: match?.match_type || "party",
      player_count: players.length,
      first_round: {
        round_number: 1,
        round_id: roundData.round_id,
        location_id: firstRound.location.id,
        mapillary_image_id: firstRound.location.mapillary_image_id,
        started_at: roundData.started_at,
        ends_at: roundData.ends_at,
        server_time: roundData.server_time,
      },
    });
  } catch (error) {
    console.error("Error starting match:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request body", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
