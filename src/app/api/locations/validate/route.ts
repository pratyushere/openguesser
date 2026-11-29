/**
 * API Route: Validate location
 * GET /api/locations/validate?imageId=xxx
 */

import { NextRequest, NextResponse } from "next/server";
import { validateLocation } from "@/lib/locations/location-service";
import { z } from "zod";

const QuerySchema = z.object({
  imageId: z.string().min(1),
});

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const params = QuerySchema.parse({
      imageId: searchParams.get("imageId"),
    });

    const result = await validateLocation(params.imageId);

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error validating location:", error);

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
