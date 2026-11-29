/**
 * API Route: List all available countries
 * GET /api/countries
 */

import { NextResponse } from "next/server";
import { getAllCountries } from "@/lib/geography/country-detector";

export async function GET() {
  try {
    const countries = await getAllCountries();

    return NextResponse.json({ countries, count: countries.length });
  } catch (error) {
    console.error("Error fetching countries:", error);

    return NextResponse.json(
      { error: "Failed to load countries data" },
      { status: 500 }
    );
  }
}
