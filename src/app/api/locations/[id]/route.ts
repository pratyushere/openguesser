/**
 * API Route: Get location details (after round ends)
 * GET /api/locations/:id
 * 
 * Returns full location details including coordinates.
 * This should ONLY be called after a guess is submitted.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = await createClient();

    const { data: location, error } = await supabase
      .from("locations")
      .select("*")
      .eq("id", params.id)
      .single();

    if (error || !location) {
      return NextResponse.json({ error: "Location not found" }, { status: 404 });
    }

    return NextResponse.json({
      id: location.id,
      lat: location.lat,
      lng: location.lng,
      countryCode: location.country_code,
      mapillaryImageId: location.mapillary_image_id,
      heading: location.heading,
      isPano: location.is_pano,
      qualityScore: location.quality_score,
    });
  } catch (error) {
    console.error("Error fetching location:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
