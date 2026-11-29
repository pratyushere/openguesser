"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Trophy,
  MapPin,
  Clock,
  Home,
  Share2,
  Loader2,
  Target,
} from "lucide-react";

interface GameSummary {
  gameId: string;
  status: string;
  totalScore: number;
  settings: {
    rounds: number;
    timeLimit: number;
  };
  rounds: Array<{
    roundNumber: number;
    guess: {
      lat: number;
      lng: number;
      distanceKm: number;
      score: number;
      timeTakenMs: number;
    } | null;
    actualLocation: {
      lat: number;
      lng: number;
      countryCode: string;
    } | null;
  }>;
  createdAt: string;
  completedAt: string;
}

export default function GameSummaryPage() {
  const params = useParams();
  const router = useRouter();
  const gameId = params.id as string;

  const [summary, setSummary] = useState<GameSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchSummary = async () => {
      try {
        const response = await fetch(`/api/games/${gameId}`);

        if (!response.ok) {
          throw new Error("Failed to fetch game summary");
        }

        const data = await response.json();
        setSummary(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load summary");
      } finally {
        setLoading(false);
      }
    };

    fetchSummary();
  }, [gameId]);

  const handleShare = async () => {
    if (!summary) return;

    const shareText = `I scored ${summary.totalScore.toLocaleString()} points on OpenGuessr! 🌍\n\nPlay for free at ${
      window.location.origin
    }`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: "OpenGuessr Game Results",
          text: shareText,
        });
      } catch (err) {
        // User cancelled or share failed
      }
    } else {
      // Fallback: copy to clipboard
      await navigator.clipboard.writeText(shareText);
      alert("Results copied to clipboard!");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-destructive">{error || "Game not found"}</p>
        <Button onClick={() => router.push("/play")}>Back to Play</Button>
      </div>
    );
  }

  const totalTime = summary.rounds.reduce(
    (sum, r) => sum + (r.guess?.timeTakenMs || 0),
    0
  );
  const averageScore = summary.totalScore / summary.settings.rounds;
  const averageDistance =
    summary.rounds.reduce((sum, r) => sum + (r.guess?.distanceKm || 0), 0) /
    summary.settings.rounds;
  const perfectGuesses = summary.rounds.filter(
    (r) => r.guess && r.guess.distanceKm < 1
  ).length;

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20 py-12 px-4">
      <div className="container mx-auto max-w-4xl">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-primary/10 mb-4">
            <Trophy className="w-10 h-10 text-primary" />
          </div>
          <h1 className="text-5xl font-bold mb-2">Game Complete!</h1>
          <p className="text-muted-foreground">
            Here's how you did across {summary.settings.rounds} rounds
          </p>
        </div>

        {/* Score Card */}
        <div className="bg-gradient-to-br from-primary/20 to-primary/5 border-2 border-primary rounded-2xl p-8 mb-8 text-center">
          <div className="text-6xl font-bold text-primary mb-2 animate-in zoom-in duration-500">
            {summary.totalScore.toLocaleString()}
          </div>
          <div className="text-lg text-muted-foreground">Total Score</div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-background border rounded-lg p-4 text-center">
            <div className="text-2xl font-bold">{averageScore.toFixed(0)}</div>
            <div className="text-sm text-muted-foreground">Avg Score</div>
          </div>

          <div className="bg-background border rounded-lg p-4 text-center">
            <div className="text-2xl font-bold">
              {averageDistance.toFixed(1)} km
            </div>
            <div className="text-sm text-muted-foreground">Avg Distance</div>
          </div>

          <div className="bg-background border rounded-lg p-4 text-center">
            <div className="text-2xl font-bold">
              {(totalTime / 1000 / 60).toFixed(1)}m
            </div>
            <div className="text-sm text-muted-foreground">Total Time</div>
          </div>

          <div className="bg-background border rounded-lg p-4 text-center">
            <div className="text-2xl font-bold">{perfectGuesses}</div>
            <div className="text-sm text-muted-foreground">Perfect Guesses</div>
          </div>
        </div>

        {/* Round Breakdown */}
        <div className="bg-background border rounded-lg p-6 mb-8">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
            <Target className="w-5 h-5" />
            Round Breakdown
          </h2>

          <div className="space-y-3">
            {summary.rounds.map((round) => {
              const guess = round.guess;
              const scorePercent = guess ? (guess.score / 5000) * 100 : 0;

              return (
                <div
                  key={round.roundNumber}
                  className="flex items-center gap-4 p-3 rounded-lg bg-muted/30"
                >
                  <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 font-bold">
                    {round.roundNumber}
                  </div>

                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold">
                        {guess?.score.toLocaleString() || 0} pts
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {guess?.distanceKm.toFixed(2) || "N/A"} km
                      </span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2">
                      <div
                        className={`h-2 rounded-full transition-all ${
                          scorePercent >= 80
                            ? "bg-green-500"
                            : scorePercent >= 50
                            ? "bg-yellow-500"
                            : "bg-orange-500"
                        }`}
                        style={{ width: `${scorePercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="text-xs text-muted-foreground">
                    {guess
                      ? `${(guess.timeTakenMs / 1000).toFixed(0)}s`
                      : "No guess"}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button size="lg" onClick={() => router.push("/play")}>
            <Home className="mr-2 h-5 w-5" />
            Play Again
          </Button>

          <Button size="lg" variant="outline" onClick={handleShare}>
            <Share2 className="mr-2 h-5 w-5" />
            Share Results
          </Button>
        </div>

        {/* Free Features Reminder */}
        <div className="mt-12 text-center text-sm text-muted-foreground">
          <p>💚 Unlimited games, no subscription required</p>
          <p className="mt-1">
            GeoGuessr would charge you $3.99/month for this. OpenGuessr is free
            forever.
          </p>
        </div>
      </div>
    </div>
  );
}
