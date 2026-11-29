/**
 * API Route: Generate random location
 * GET /api/locations/random
 * 
 * DEPRECATED: Use /api/locations/random-from-pool instead.
 * This endpoint still works for testing but uses dynamic generation.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const count = parseInt(searchParams.get("count") || "1", 10);

    const supabase = await createClient();

    // Fetch random locations from pool
    const { data: locations, error } = await supabase
      .from("locations")
      .select("id, mapillary_image_id, lat, lng, country_code")
      .order("quality_score", { ascending: false })
      .limit(count * 10);

    if (error || !locations || locations.length === 0) {
      return NextResponse.json(
        { error: "No locations available. Run `npm run seed` to populate the pool." },
        { status: 404 }
      );
    }

    // Shuffle and pick
    const shuffled = locations.sort(() => Math.random() - 0.5);
    const selected = shuffled[0];

    // Return full details for testing (normally we wouldn't expose coords)
    return NextResponse.json({
      id: selected.id,
      imageId: selected.mapillary_image_id,
      coordinate: {
        lat: selected.lat,
        lng: selected.lng,
      },
      country: selected.country_code,
    });
  } catch (error) {
    console.error("Error generating random location:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
