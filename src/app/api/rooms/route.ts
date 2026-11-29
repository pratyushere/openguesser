/**
 * API Route: Rooms CRUD
 * GET /api/rooms - List public rooms
 * POST /api/rooms - Create new room
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const CreateRoomSchema = z.object({
  name: z.string().min(1).max(100),
  isPublic: z.boolean().default(true),
  password: z.string().min(4).max(50).optional(),
  maxPlayers: z.number().int().min(2).max(20).default(10),
  
  // Game settings
  mapId: z.string().uuid().optional(),
  gameMode: z.enum(["classic", "moving", "no-move", "nmpz", "country-streak"]).default("classic"),
  rounds: z.number().int().min(1).max(20).default(5),
  timeLimit: z.number().int().min(0).max(600).default(0),
  movementAllowed: z.boolean().default(true),
  panAllowed: z.boolean().default(true),
  zoomAllowed: z.boolean().default(true),
});

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();

    // Get public rooms list
    const { data: rooms, error } = await supabase
      .from("public_rooms_list")
      .select("*")
      .limit(50);

    if (error) {
      console.error("Failed to fetch rooms:", error);
      return NextResponse.json({ error: "Failed to fetch rooms" }, { status: 500 });
    }

    return NextResponse.json(rooms || []);
  } catch (error) {
    console.error("Error fetching rooms:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const params = CreateRoomSchema.parse(body);

    const supabase = await createClient();

    // Get user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Hash password if provided
    let passwordHash: string | null = null;
    if (params.password) {
      // Use Postgres crypt function
      const { data: hashResult } = await supabase.rpc("crypt", {
        password: params.password,
        salt: await supabase.rpc("gen_salt", { type: "bf" }),
      });
      passwordHash = hashResult;
    }

    // Create room
    const { data: room, error } = await supabase
      .from("rooms")
      .insert({
        name: params.name,
        host_id: user.id,
        is_public: params.isPublic,
        password_hash: passwordHash,
        max_players: params.maxPlayers,
        map_id: params.mapId,
        game_mode: params.gameMode,
        rounds: params.rounds,
        time_limit: params.timeLimit,
        movement_allowed: params.movementAllowed,
        pan_allowed: params.panAllowed,
        zoom_allowed: params.zoomAllowed,
      })
      .select()
      .single();

    if (error) {
      console.error("Failed to create room:", error);
      return NextResponse.json({ error: "Failed to create room" }, { status: 500 });
    }

    // Add host as first player
    const { error: playerError } = await supabase.from("room_players").insert({
      room_id: room.id,
      user_id: user.id,
      is_host: true,
      is_ready: false,
    });

    if (playerError) {
      console.error("Failed to add host to room:", playerError);
      // Clean up room
      await supabase.from("rooms").delete().eq("id", room.id);
      return NextResponse.json({ error: "Failed to create room" }, { status: 500 });
    }

    return NextResponse.json(room);
  } catch (error) {
    console.error("Error creating room:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request body", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
