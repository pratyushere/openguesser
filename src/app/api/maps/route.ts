/**
 * API Route: Maps CRUD
 * GET /api/maps - List maps (with filters)
 * POST /api/maps - Create new map
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const CreateMapSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  visibility: z.enum(["private", "unlisted", "public"]).default("private"),
  bounds: z
    .object({
      minLat: z.number().min(-90).max(90),
      maxLat: z.number().min(-90).max(90),
      minLng: z.number().min(-180).max(180),
      maxLng: z.number().min(-180).max(180),
    })
    .optional(),
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const supabase = await createClient();

    // Parse filters
    const filter = searchParams.get("filter") || "public"; // public, popular, newest, mine
    const search = searchParams.get("search");
    const creator = searchParams.get("creator"); // username
    const page = parseInt(searchParams.get("page") || "1");
    const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 50);
    const offset = (page - 1) * limit;

    let query = supabase
      .from("maps")
      .select(
        `
        *,
        owner:profiles!maps_owner_id_fkey(id, username, avatar_url),
        location_count:map_locations(count)
      `,
        { count: "exact" }
      );

    // Apply filters
    if (filter === "public") {
      query = query.eq("visibility", "public");
    } else if (filter === "popular") {
      query = query.eq("visibility", "public").order("play_count", { ascending: false });
    } else if (filter === "newest") {
      query = query.eq("visibility", "public").order("created_at", { ascending: false });
    } else if (filter === "featured") {
      query = query.eq("visibility", "public").eq("is_featured", true);
    } else if (filter === "mine") {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      
      if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      
      query = query.eq("owner_id", user.id);
    }

    // Search by name
    if (search) {
      query = query.ilike("name", `%${search}%`);
    }

    // Filter by creator
    if (creator) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("id")
        .eq("username", creator)
        .single();

      if (profile) {
        query = query.eq("owner_id", profile.id);
      }
    }

    // Pagination
    query = query.range(offset, offset + limit - 1);

    const { data: maps, error, count } = await query;

    if (error) {
      console.error("Failed to fetch maps:", error);
      return NextResponse.json({ error: "Failed to fetch maps" }, { status: 500 });
    }

    return NextResponse.json({
      maps: maps || [],
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching maps:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const params = CreateMapSchema.parse(body);

    const supabase = await createClient();

    // Get user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Create map
    const { data: map, error } = await supabase
      .from("maps")
      .insert({
        owner_id: user.id,
        name: params.name,
        description: params.description,
        visibility: params.visibility,
        bounds: params.bounds,
      })
      .select()
      .single();

    if (error) {
      console.error("Failed to create map:", error);
      
      if (error.message.includes("Rate limit")) {
        return NextResponse.json(
          { error: "Rate limit exceeded. Maximum 10 maps per 24 hours." },
          { status: 429 }
        );
      }
      
      return NextResponse.json({ error: "Failed to create map" }, { status: 500 });
    }

    return NextResponse.json(map);
  } catch (error) {
    console.error("Error creating map:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request body", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
