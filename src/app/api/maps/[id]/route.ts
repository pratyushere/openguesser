/**
 * API Route: Single Map Operations
 * GET /api/maps/:id - Get map details
 * PATCH /api/maps/:id - Update map
 * DELETE /api/maps/:id - Delete map
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const UpdateMapSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  visibility: z.enum(["private", "unlisted", "public"]).optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = await createClient();

    // Fetch map with locations and owner info
    const { data: map, error } = await supabase
      .from("maps")
      .select(
        `
        *,
        owner:profiles!maps_owner_id_fkey(id, username, avatar_url),
        locations:map_locations(
          id,
          order_index,
          location:locations(*)
        )
      `
      )
      .eq("id", params.id)
      .single();

    if (error || !map) {
      return NextResponse.json({ error: "Map not found" }, { status: 404 });
    }

    // Check if user can access this map
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (
      map.visibility === "private" &&
      (!user || map.owner_id !== user.id)
    ) {
      return NextResponse.json({ error: "Map not found" }, { status: 404 });
    }

    return NextResponse.json(map);
  } catch (error) {
    console.error("Error fetching map:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const updates = UpdateMapSchema.parse(body);

    const supabase = await createClient();

    // Get user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Update map (RLS ensures only owner can update)
    const { data: map, error } = await supabase
      .from("maps")
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq("id", params.id)
      .eq("owner_id", user.id)
      .select()
      .single();

    if (error || !map) {
      return NextResponse.json(
        { error: "Map not found or unauthorized" },
        { status: 404 }
      );
    }

    return NextResponse.json(map);
  } catch (error) {
    console.error("Error updating map:", error);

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
  { params }: { params: { id: string } }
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

    // Delete map (RLS ensures only owner can delete)
    const { error } = await supabase
      .from("maps")
      .delete()
      .eq("id", params.id)
      .eq("owner_id", user.id);

    if (error) {
      return NextResponse.json(
        { error: "Map not found or unauthorized" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting map:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
