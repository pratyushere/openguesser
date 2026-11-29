/**
 * API Route: Kick Player
 * POST /api/rooms/:code/kick
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const KickPlayerSchema = z.object({
  userId: z.string().uuid(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: { code: string } }
) {
  try {
    const body = await request.json();
    const { userId } = KickPlayerSchema.parse(body);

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
      .select("id, host_id")
      .eq("code", params.code.toUpperCase())
      .single();

    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    // Check if user is host
    if (room.host_id !== user.id) {
      return NextResponse.json(
        { error: "Only the host can kick players" },
        { status: 403 }
      );
    }

    // Can't kick yourself
    if (userId === user.id) {
      return NextResponse.json({ error: "Cannot kick yourself" }, { status: 400 });
    }

    // Remove player (RLS policy allows host to delete)
    const { error } = await supabase
      .from("room_players")
      .delete()
      .eq("room_id", room.id)
      .eq("user_id", userId);

    if (error) {
      console.error("Failed to kick player:", error);
      return NextResponse.json({ error: "Failed to kick player" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error kicking player:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request body", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
