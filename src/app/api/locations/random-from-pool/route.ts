/**
 * API Route: Get random locations from the seeded pool
 * GET /api/locations/random-from-pool?mapId=xxx&count=5&countries=US,FR,DE
 * 
 * SECURITY NOTE: This endpoint returns only location IDs, NOT coordinates.
 * Coordinates are revealed only after the round ends, preventing client-side
 * lookup of the answer. However, Mapillary image IDs CAN be looked up on
 * mapillary.com, so motivated players could still find the answer. This is
 * a known limitation when using public imagery APIs.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const QuerySchema = z.object({
  mapId: z.string().uuid().optional(),
  count: z.coerce.number().int().min(1).max(50).default(5),
  countries: z.string().optional(), // Comma-separated ISO codes
});

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const params = QuerySchema.parse({
      mapId: searchParams.get("mapId"),
      count: searchParams.get("count"),
      countries: searchParams.get("countries"),
    });

    const supabase = await createClient();

    // Build query
    let query = supabase
      .from("locations")
      .select("id, mapillary_image_id, country_code")
      .order("quality_score", { ascending: false });

    // Filter by countries if specified
    if (params.countries) {
      const countryCodes = params.countries
        .split(",")
        .map((c) => c.trim().toUpperCase());
      query = query.in("country_code", countryCodes);
    }

    // If mapId specified, filter to map_locations junction
    // For now, we'll select from all locations (World map)
    // TODO: Implement map filtering via map_locations junction table

    // Get more than needed, then randomize client-side
    const { data: locations, error } = await query.limit(params.count * 10);

    if (error) {
      console.error("Database error:", error);
      return NextResponse.json(
        { error: "Failed to fetch locations" },
        { status: 500 }
      );
    }

    if (!locations || locations.length === 0) {
      return NextResponse.json(
        { error: "No locations found matching criteria" },
        { status: 404 }
      );
    }

    // Shuffle and pick requested count
    const shuffled = locations.sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, params.count);

    // Return ONLY IDs and Mapillary image IDs (NOT coordinates!)
    const response = selected.map((loc) => ({
      id: loc.id,
      mapillaryImageId: loc.mapillary_image_id,
      countryCode: loc.country_code,
    }));

    return NextResponse.json({ locations: response });
  } catch (error) {
    console.error("Error in random-from-pool:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid query parameters", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
