/**
 * API Route: Report Map
 * POST /api/maps/:id/report - Report inappropriate map
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const ReportSchema = z.object({
  reason: z.enum([
    "inappropriate_content",
    "spam",
    "misleading",
    "copyright",
    "other",
  ]),
  description: z.string().max(500).optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const data = ReportSchema.parse(body);

    const supabase = await createClient();

    // Get user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if already reported by this user
    const { data: existing } = await supabase
      .from("map_reports")
      .select("id")
      .eq("map_id", params.id)
      .eq("reporter_id", user.id)
      .single();

    if (existing) {
      return NextResponse.json(
        { error: "You have already reported this map" },
        { status: 400 }
      );
    }

    // Create report
    const { error } = await supabase.from("map_reports").insert({
      map_id: params.id,
      reporter_id: user.id,
      reason: data.reason,
      description: data.description,
    });

    if (error) {
      console.error("Failed to create report:", error);
      return NextResponse.json(
        { error: "Failed to submit report" },
        { status: 500 }
      );
    }

    // Increment report count on map
    await supabase.rpc("increment", {
      table_name: "maps",
      row_id: params.id,
      column_name: "reported_count",
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error reporting map:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request body", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
