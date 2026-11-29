/**
 * API Route: Validate location before starting round
 * GET /api/locations/validate/:id
 * 
 * Checks if the Mapillary image still exists.
 * If it doesn't, returns a fallback location ID.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { validateImage } from "@/lib/mapillary";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = await createClient();

    // 1. Fetch location from database
    const { data: location, error } = await supabase
      .from("locations")
      .select("id, mapillary_image_id, country_code")
      .eq("id", params.id)
      .single();

    if (error || !location) {
      return NextResponse.json({ error: "Location not found" }, { status: 404 });
    }

    // 2. Validate Mapillary image still exists
    const isValid = await validateImage(location.mapillary_image_id);

    if (isValid) {
      return NextResponse.json({
        valid: true,
        locationId: location.id,
        mapillaryImageId: location.mapillary_image_id,
      });
    }

    // 3. Image no longer exists - find fallback
    console.warn(
      `Image ${location.mapillary_image_id} no longer exists, finding fallback...`
    );

    const { data: fallback } = await supabase
      .from("locations")
      .select("id, mapillary_image_id")
      .eq("country_code", location.country_code)
      .neq("id", location.id)
      .order("quality_score", { ascending: false })
      .limit(1)
      .single();

    if (!fallback) {
      return NextResponse.json(
        { valid: false, error: "No fallback location available" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      valid: true,
      locationId: fallback.id,
      mapillaryImageId: fallback.mapillary_image_id,
      isFallback: true,
    });
  } catch (error) {
    console.error("Error validating location:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
