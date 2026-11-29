/**
 * API Route: Start Next Round
 * POST /api/matches/:id/next-round
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(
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

    // Get match
    const { data: match } = await supabase
      .from("matches")
      .select("*, room:rooms(*)")
      .eq("id", params.id)
      .single();

    if (!match) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }

    // Check if user is host
    if (match.room?.host_id !== user.id) {
      return NextResponse.json(
        { error: "Only the host can start the next round" },
        { status: 403 }
      );
    }

    const nextRoundNumber = match.current_round_number + 1;

    // Check if match is complete
    const { data: totalRounds } = await supabase
      .from("match_rounds")
      .select("round_number", { count: "exact", head: true })
      .eq("match_id", params.id);

    if (nextRoundNumber > (totalRounds?.length || 0)) {
      // Complete match
      await supabase.rpc("complete_match", { p_match_id: params.id });

      return NextResponse.json({
        completed: true,
        message: "Match completed",
      });
    }

    // Check if any player eliminated (duel mode)
    if (match.match_type === "duel") {
      const { data: eliminated } = await supabase
        .from("match_players")
        .select("user_id")
        .eq("match_id", params.id)
        .eq("is_eliminated", true)
        .limit(1);

      if (eliminated && eliminated.length > 0) {
        // End match early - someone died
        await supabase.rpc("complete_match", { p_match_id: params.id });

        return NextResponse.json({
          completed: true,
          message: "Match completed - player eliminated",
        });
      }
    }

    // Get next round
    const { data: nextRound } = await supabase
      .from("match_rounds")
      .select("*, location:locations(*)")
      .eq("match_id", params.id)
      .eq("round_number", nextRoundNumber)
      .single();

    if (!nextRound) {
      return NextResponse.json({ error: "Next round not found" }, { status: 404 });
    }

    // Start next round
    const { data: roundData, error: startError } = await supabase.rpc(
      "start_match_round",
      {
        p_match_id: params.id,
        p_round_number: nextRoundNumber,
        p_time_limit_seconds: match.room?.time_limit || 0,
      }
    );

    if (startError) {
      console.error("Failed to start next round:", startError);
      return NextResponse.json(
        { error: "Failed to start round" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      round_number: nextRoundNumber,
      round_id: roundData.round_id,
      location_id: nextRound.location.id,
      mapillary_image_id: nextRound.location.mapillary_image_id,
      started_at: roundData.started_at,
      ends_at: roundData.ends_at,
      server_time: roundData.server_time,
    });
  } catch (error) {
    console.error("Error starting next round:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
