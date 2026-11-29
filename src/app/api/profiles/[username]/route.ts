/**
 * API Route: Get user profile by username
 * GET /api/profiles/:username
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  request: NextRequest,
  { params }: { params: { username: string } }
) {
  try {
    const supabase = await createClient();

    // Fetch profile
    const { data: profile, error } = await supabase
      .from("profiles")
      .select(
        `
        *,
        badges:user_badges(
          badge_id,
          earned_at,
          badge:badges(*)
        )
      `
      )
      .eq("username", params.username)
      .single();

    if (error || !profile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    // Fetch recent games
    const { data: recentGames } = await supabase
      .from("games")
      .select("id, mode, total_score, created_at, completed_at")
      .eq("user_id", profile.id)
      .eq("status", "completed")
      .order("completed_at", { ascending: false })
      .limit(10);

    // Calculate favorite mode
    const { data: modeStats } = await supabase
      .from("games")
      .select("mode")
      .eq("user_id", profile.id)
      .eq("status", "completed");

    let favoriteMode = "classic";
    if (modeStats && modeStats.length > 0) {
      const modeCounts = modeStats.reduce((acc: any, game) => {
        acc[game.mode] = (acc[game.mode] || 0) + 1;
        return acc;
      }, {});

      favoriteMode = Object.entries(modeCounts).reduce((a: any, b: any) =>
        a[1] > b[1] ? a : b
      )[0];
    }

    return NextResponse.json({
      id: profile.id,
      username: profile.username,
      displayName: profile.display_name,
      avatarUrl: profile.avatar_url,
      createdAt: profile.created_at,
      stats: {
        totalGames: profile.total_games,
        totalScore: profile.total_score,
        bestGameScore: profile.best_game_score,
        averageScore:
          profile.total_games > 0
            ? Math.round(profile.total_score / profile.total_games)
            : 0,
        perfectRounds: profile.perfect_rounds,
        longestCountryStreak: profile.longest_country_streak,
        currentDailyStreak: profile.current_daily_streak,
        longestDailyStreak: profile.longest_daily_streak,
        favoriteMode,
      },
      badges: profile.badges?.map((ub: any) => ({
        ...ub.badge,
        earnedAt: ub.earned_at,
      })),
      recentGames: recentGames || [],
    });
  } catch (error) {
    console.error("Error fetching profile:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
