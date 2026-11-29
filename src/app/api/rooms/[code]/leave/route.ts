/**
 * API Route: Leave Room
 * POST /api/rooms/:code/leave
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(
  request: NextRequest,
  { params }: { params: { code: string } }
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

    // Get room
    const { data: room } = await supabase
      .from("rooms")
      .select("id")
      .eq("code", params.code.toUpperCase())
      .single();

    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    // Remove player (triggers host transfer if needed)
    const { error } = await supabase
      .from("room_players")
      .delete()
      .eq("room_id", room.id)
      .eq("user_id", user.id);

    if (error) {
      console.error("Failed to leave room:", error);
      return NextResponse.json({ error: "Failed to leave room" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error leaving room:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
