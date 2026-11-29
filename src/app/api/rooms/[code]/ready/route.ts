/**
 * API Route: Toggle Ready Status
 * POST /api/rooms/:code/ready
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const ReadySchema = z.object({
  isReady: z.boolean(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: { code: string } }
) {
  try {
    const body = await request.json();
    const { isReady } = ReadySchema.parse(body);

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

    // Update ready status
    const { error } = await supabase
      .from("room_players")
      .update({ is_ready: isReady })
      .eq("room_id", room.id)
      .eq("user_id", user.id);

    if (error) {
      console.error("Failed to update ready status:", error);
      return NextResponse.json(
        { error: "Failed to update ready status" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating ready status:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request body", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
