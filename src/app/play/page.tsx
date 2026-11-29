"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { GameSettingsModal } from "@/components/game-settings-modal";
import { Play, Zap, Trophy, Calendar } from "lucide-react";
import { GameMode, GameSettings } from "@/types/game";

export default function PlayPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleStartGame = async (mode: GameMode, settings: GameSettings) => {
    setLoading(true);

    try {
      const response = await fetch("/api/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roundsCount: settings.rounds,
          timeLimit: settings.timeLimit,
          movementAllowed: settings.movementAllowed,
          panAllowed: settings.panAllowed,
          zoomAllowed: settings.zoomAllowed,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to create game");
      }

      const { gameId } = await response.json();
      router.push(`/game/${gameId}`);
    } catch (error) {
      console.error("Failed to start game:", error);
      setLoading(false);
    }
  };

  const handleQuickPlay = async () => {
    // Quick start with default settings
    await handleStartGame("classic", {
      rounds: 5,
      timeLimit: 0,
      movementAllowed: true,
      panAllowed: true,
      zoomAllowed: true,
    });
  };

  return (
    <div className="container mx-auto px-4 py-16">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold mb-4">Play OpenGuessr</h1>
          <p className="text-xl text-muted-foreground">
            All features are free. No limits. No subscriptions.
          </p>
        </div>

        {/* Quick Play Section */}
        <div className="grid gap-6 md:grid-cols-2 mb-12">
          <div className="bg-primary/10 border-2 border-primary rounded-lg p-8">
            <div className="flex items-center gap-3 mb-4">
              <Play className="w-8 h-8 text-primary" />
              <h2 className="text-2xl font-bold">Quick Play</h2>
            </div>
            <p className="text-muted-foreground mb-6">
              Jump right in with classic settings: 5 rounds, unlimited time, full movement
            </p>
            <Button
              size="lg"
              className="w-full"
              onClick={handleQuickPlay}
              disabled={loading}
            >
              {loading ? "Starting..." : "Play Now"}
            </Button>
          </div>

          <div className="bg-muted/50 rounded-lg p-8 border-2">
            <div className="flex items-center gap-3 mb-4">
              <Zap className="w-8 h-8 text-yellow-500" />
              <h2 className="text-2xl font-bold">Custom Game</h2>
            </div>
            <p className="text-muted-foreground mb-6">
              Choose your mode, set time limits, and customize rules
            </p>
            <GameSettingsModal onStart={handleStartGame} />
          </div>
        </div>

        {/* Coming Soon Section */}
        <div className="border-t pt-12">
          <h3 className="text-2xl font-bold mb-6 text-center">Coming Soon</h3>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="bg-muted/30 rounded-lg p-6 opacity-60">
              <Trophy className="w-6 h-6 mb-2 text-muted-foreground" />
              <h4 className="font-semibold mb-2">Multiplayer Rooms</h4>
              <p className="text-sm text-muted-foreground">
                Compete with friends in real-time
              </p>
            </div>

            <div className="bg-muted/30 rounded-lg p-6 opacity-60">
              <Calendar className="w-6 h-6 mb-2 text-muted-foreground" />
              <h4 className="font-semibold mb-2">Daily Challenge</h4>
              <p className="text-sm text-muted-foreground">
                Same 5 locations for everyone, global leaderboard
              </p>
            </div>

            <div className="bg-muted/30 rounded-lg p-6 opacity-60">
              <Play className="w-6 h-6 mb-2 text-muted-foreground" />
              <h4 className="font-semibold mb-2">Custom Maps</h4>
              <p className="text-sm text-muted-foreground">
                Create and share your own location maps
              </p>
            </div>
          </div>
        </div>

        {/* Free Features Callout */}
        <div className="mt-12 bg-green-500/10 border-2 border-green-500/20 rounded-lg p-6 text-center">
          <p className="text-lg font-semibold text-green-700 dark:text-green-400">
            💚 Everything is FREE forever
          </p>
          <p className="text-sm text-muted-foreground mt-2">
            GeoGuessr charges $3.99/month or $39.99/year for these features. We believe
            geography games should be accessible to everyone.
          </p>
        </div>
      </div>
    </div>
  );
}
