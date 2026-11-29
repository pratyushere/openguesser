/**
 * API Route: Single Room Operations
 * GET /api/rooms/:code - Get room details
 * PATCH /api/rooms/:code - Update room settings (host only)
 * DELETE /api/rooms/:code - Delete room (host only)
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const UpdateRoomSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  maxPlayers: z.number().int().min(2).max(20).optional(),
  mapId: z.string().uuid().nullable().optional(),
  gameMode: z.enum(["classic", "moving", "no-move", "nmpz", "country-streak"]).optional(),
  rounds: z.number().int().min(1).max(20).optional(),
  timeLimit: z.number().int().min(0).max(600).optional(),
  movementAllowed: z.boolean().optional(),
  panAllowed: z.boolean().optional(),
  zoomAllowed: z.boolean().optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: { code: string } }
) {
  try {
    const supabase = await createClient();

    // Get room details
    const { data: result, error } = await supabase.rpc("get_room_details", {
      p_room_id: (
        await supabase
          .from("rooms")
          .select("id")
          .eq("code", params.code.toUpperCase())
          .single()
      ).data?.id,
    });

    if (error || !result || result.length === 0) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    const roomDetails = result[0];

    return NextResponse.json({
      room: roomDetails.room_data,
      players: roomDetails.players,
      chat: roomDetails.chat_messages,
    });
  } catch (error) {
    console.error("Error fetching room:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { code: string } }
) {
  try {
    const body = await request.json();
    const updates = UpdateRoomSchema.parse(body);

    const supabase = await createClient();

    // Get user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get room ID
    const { data: roomData } = await supabase
      .from("rooms")
      .select("id, host_id")
      .eq("code", params.code.toUpperCase())
      .single();

    if (!roomData) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    // Check if user is host
    if (roomData.host_id !== user.id) {
      return NextResponse.json(
        { error: "Only the host can update room settings" },
        { status: 403 }
      );
    }

    // Update room (RLS ensures only host can update)
    const updateData: any = {};
    if (updates.name) updateData.name = updates.name;
    if (updates.maxPlayers) updateData.max_players = updates.maxPlayers;
    if (updates.mapId !== undefined) updateData.map_id = updates.mapId;
    if (updates.gameMode) updateData.game_mode = updates.gameMode;
    if (updates.rounds) updateData.rounds = updates.rounds;
    if (updates.timeLimit !== undefined) updateData.time_limit = updates.timeLimit;
    if (updates.movementAllowed !== undefined)
      updateData.movement_allowed = updates.movementAllowed;
    if (updates.panAllowed !== undefined) updateData.pan_allowed = updates.panAllowed;
    if (updates.zoomAllowed !== undefined) updateData.zoom_allowed = updates.zoomAllowed;

    const { data: room, error } = await supabase
      .from("rooms")
      .update(updateData)
      .eq("id", roomData.id)
      .select()
      .single();

    if (error) {
      console.error("Failed to update room:", error);
      return NextResponse.json({ error: "Failed to update room" }, { status: 500 });
    }

    return NextResponse.json(room);
  } catch (error) {
    console.error("Error updating room:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request body", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(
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
    const { data: roomData } = await supabase
      .from("rooms")
      .select("id, host_id")
      .eq("code", params.code.toUpperCase())
      .single();

    if (!roomData) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    // Check if user is host
    if (roomData.host_id !== user.id) {
      return NextResponse.json(
        { error: "Only the host can delete the room" },
        { status: 403 }
      );
    }

    // Delete room (cascade deletes players and chat)
    const { error } = await supabase.from("rooms").delete().eq("id", roomData.id);

    if (error) {
      console.error("Failed to delete room:", error);
      return NextResponse.json({ error: "Failed to delete room" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting room:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
