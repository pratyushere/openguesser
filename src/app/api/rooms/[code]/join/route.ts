/**
 * API Route: Join Room
 * POST /api/rooms/:code/join
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const JoinRoomSchema = z.object({
  password: z.string().optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: { code: string } }
) {
  try {
    const body = await request.json();
    const { password } = JoinRoomSchema.parse(body);

    const supabase = await createClient();

    // Get user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get room
    const { data: room, error: roomError } = await supabase
      .from("rooms")
      .select("*")
      .eq("code", params.code.toUpperCase())
      .single();

    if (roomError || !room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    // Check if already in room
    const { data: existingPlayer } = await supabase
      .from("room_players")
      .select("id")
      .eq("room_id", room.id)
      .eq("user_id", user.id)
      .single();

    if (existingPlayer) {
      return NextResponse.json({ success: true, alreadyMember: true });
    }

    // Check if can join
    const { data: canJoin, error: checkError } = await supabase.rpc("can_join_room", {
      p_room_id: room.id,
      p_user_id: user.id,
      p_password: password || null,
    });

    if (checkError || !canJoin) {
      return NextResponse.json(
        {
          error: room.password_hash
            ? "Invalid password"
            : "Cannot join room (full or already started)",
        },
        { status: 403 }
      );
    }

    // Add player to room
    const { error: joinError } = await supabase.from("room_players").insert({
      room_id: room.id,
      user_id: user.id,
      is_host: false,
      is_ready: false,
    });

    if (joinError) {
      console.error("Failed to join room:", joinError);
      return NextResponse.json({ error: "Failed to join room" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error joining room:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request body", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
