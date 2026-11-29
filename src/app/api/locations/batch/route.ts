/**
 * API Route: Generate multiple locations
 * POST /api/locations/batch
 */

import { NextRequest, NextResponse } from "next/server";
import { generateLocations } from "@/lib/locations/location-service";
import { RegionName } from "@/lib/mapillary/client";
import { z } from "zod";

const RequestSchema = z.object({
  count: z.number().int().min(1).max(50),
  region: z.enum([
    "world",
    "northAmerica",
    "europe",
    "asia",
    "southAmerica",
    "oceania",
    "africa",
  ]).optional(),
  country: z.string().optional(),
  excludeCountries: z.array(z.string()).optional(),
  minImageQuality: z.enum(["low", "medium", "high"]).optional(),
  preferPanorama: z.boolean().optional(),
  minYear: z.number().int().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const params = RequestSchema.parse(body);

    // Generate locations
    const locations = await generateLocations(params.count, {
      region: params.region as RegionName | undefined,
      country: params.country,
      excludeCountries: params.excludeCountries,
      minImageQuality: params.minImageQuality,
      preferPanorama: params.preferPanorama,
      minYear: params.minYear,
    });

    if (locations.length === 0) {
      return NextResponse.json(
        { error: "Failed to generate any locations. Please adjust filters." },
        { status: 500 }
      );
    }

    return NextResponse.json({ locations, count: locations.length });
  } catch (error) {
    console.error("Error generating locations batch:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request body", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
