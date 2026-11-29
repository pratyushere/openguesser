/**
 * API Route: Send Chat Message
 * POST /api/rooms/:code/chat
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const ChatMessageSchema = z.object({
  message: z.string().min(1).max(500),
});

export async function POST(
  request: NextRequest,
  { params }: { params: { code: string } }
) {
  try {
    const body = await request.json();
    const { message } = ChatMessageSchema.parse(body);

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

    // Check if user is in room
    const { data: player } = await supabase
      .from("room_players")
      .select("id")
      .eq("room_id", room.id)
      .eq("user_id", user.id)
      .single();

    if (!player) {
      return NextResponse.json(
        { error: "You must be in the room to chat" },
        { status: 403 }
      );
    }

    // Send message
    const { error } = await supabase.from("room_chat").insert({
      room_id: room.id,
      user_id: user.id,
      message: message.trim(),
    });

    if (error) {
      console.error("Failed to send chat message:", error);
      return NextResponse.json(
        { error: "Failed to send message" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error sending chat message:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request body", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
