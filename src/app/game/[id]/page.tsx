"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { MapillaryViewer } from "@/components/mapillary-viewer";
import { GuessMap } from "@/components/guess-map";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Loader2, Clock, Trophy } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface GameState {
  gameId: string;
  status: "in_progress" | "completed";
  currentRound: number;
  totalScore: number;
  settings: {
    rounds: number;
    timeLimit: number;
    movementAllowed: boolean;
    panAllowed: boolean;
    zoomAllowed: boolean;
  };
  rounds: Array<{
    roundNumber: number;
    locationId: string;
    mapillaryImageId: string;
    startedAt: string | null;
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
}

interface GuessResult {
  result: {
    distanceMeters: number;
    distanceKm: number;
    score: number;
    correctCountry: boolean;
    actualLocation: {
      lat: number;
      lng: number;
      countryCode: string;
    };
  };
  gameState: {
    currentRound: number;
    totalScore: number;
    isComplete: boolean;
  };
}

export default function GamePage() {
  const params = useParams();
  const router = useRouter();
  const gameId = params.id as string;

  const [gameState, setGameState] = useState<GameState | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Round state
  const [pinPlaced, setPinPlaced] = useState(false);
  const [guessCoords, setGuessCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [roundResult, setRoundResult] = useState<GuessResult["result"] | null>(null);
  const [showingResult, setShowingResult] = useState(false);
  
  // Timer state
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [timerInterval, setTimerInterval] = useState<NodeJS.Timeout | null>(null);

  // Fetch game state
  const fetchGameState = useCallback(async () => {
    try {
      const response = await fetch(`/api/games/${gameId}`);
      
      if (!response.ok) {
        throw new Error("Failed to fetch game");
      }

      const data: GameState = await response.json();
      setGameState(data);
      
      // If game is completed, redirect to summary
      if (data.status === "completed") {
        router.push(`/game/${gameId}/summary`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load game");
    } finally {
      setLoading(false);
    }
  }, [gameId, router]);

  // Load game on mount
  useEffect(() => {
    fetchGameState();
  }, [fetchGameState]);

  // Start timer when round starts
  useEffect(() => {
    if (!gameState || gameState.status !== "in_progress") return;

    const currentRoundData = gameState.rounds.find(
      (r) => r.roundNumber === gameState.currentRound
    );

    if (currentRoundData?.startedAt && !currentRoundData.guess) {
      const startTime = new Date(currentRoundData.startedAt).getTime();
      
      const interval = setInterval(() => {
        const elapsed = Date.now() - startTime;
        setTimeElapsed(Math.floor(elapsed / 1000));
        
        // Check time limit
        if (gameState.settings.timeLimit > 0 && elapsed / 1000 >= gameState.settings.timeLimit) {
          handleTimeUp();
        }
      }, 1000);

      setTimerInterval(interval);

      return () => clearInterval(interval);
    }
  }, [gameState]);

  const handleTimeUp = () => {
    // Auto-submit random guess
    if (!submitting && !showingResult) {
      const randomLat = (Math.random() * 180) - 90;
      const randomLng = (Math.random() * 360) - 180;
      handleSubmitGuess(randomLat, randomLng);
    }
  };

  const handlePinPlaced = (lat: number, lng: number) => {
    setPinPlaced(true);
    setGuessCoords({ lat, lng });
  };

  const handleSubmitGuess = async (lat: number, lng: number) => {
    if (!gameState || submitting || showingResult) return;

    setSubmitting(true);

    try {
      const response = await fetch(
        `/api/games/${gameId}/rounds/${gameState.currentRound}/guess`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lat,
            lng,
            timeTakenMs: timeElapsed * 1000,
          }),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to submit guess");
      }

      const result: GuessResult = await response.json();
      
      // Clear timer
      if (timerInterval) {
        clearInterval(timerInterval);
        setTimerInterval(null);
      }

      // Show result
      setRoundResult(result.result);
      setShowingResult(true);
      
      // Update game state
      setGameState((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          currentRound: result.gameState.currentRound,
          totalScore: result.gameState.totalScore,
          status: result.gameState.isComplete ? "completed" : "in_progress",
        };
      });

    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit guess");
    } finally {
      setSubmitting(false);
    }
  };

  const handleNextRound = async () => {
    if (!gameState) return;

    // Check if game is complete
    if (gameState.status === "completed") {
      router.push(`/game/${gameId}/summary`);
      return;
    }

    // Reset round state
    setRoundResult(null);
    setShowingResult(false);
    setPinPlaced(false);
    setGuessCoords(null);
    setTimeElapsed(0);

    // Fetch updated game state
    await fetchGameState();
  };

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !gameState) {
    return (
      <div className="h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-destructive">{error || "Game not found"}</p>
        <Button onClick={() => router.push("/play")}>Back to Play</Button>
      </div>
    );
  }

  const currentRoundData = gameState.rounds.find(
    (r) => r.roundNumber === gameState.currentRound
  );

  if (!currentRoundData) {
    return (
      <div className="h-screen flex items-center justify-center">
        <p>Round data not found</p>
      </div>
    );
  }

  const progress = ((gameState.currentRound - 1) / gameState.settings.rounds) * 100;
  const timeLimit = gameState.settings.timeLimit;
  const timeRemaining = timeLimit > 0 ? Math.max(0, timeLimit - timeElapsed) : null;

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      {/* Mapillary Viewer */}
      <MapillaryViewer
        imageId={currentRoundData.mapillaryImageId}
        canMove={gameState.settings.movementAllowed && !showingResult}
        canPan={gameState.settings.panAllowed && !showingResult}
        canZoom={gameState.settings.zoomAllowed && !showingResult}
      />

      {/* Top HUD */}
      <div className="absolute top-0 left-0 right-0 z-30 bg-gradient-to-b from-black/50 to-transparent p-4">
        <div className="container mx-auto flex items-center justify-between">
          {/* Round indicator */}
          <div className="bg-background/90 backdrop-blur-sm rounded-lg px-4 py-2 shadow-lg">
            <div className="text-sm font-medium">
              Round {gameState.currentRound} of {gameState.settings.rounds}
            </div>
            <Progress value={progress} className="mt-1 w-32" />
          </div>

          {/* Timer */}
          {timeLimit > 0 && timeRemaining !== null && !showingResult && (
            <div
              className={`bg-background/90 backdrop-blur-sm rounded-lg px-4 py-2 shadow-lg ${
                timeRemaining < 10 ? "animate-pulse text-destructive" : ""
              }`}
            >
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                <span className="font-mono font-medium">
                  {Math.floor(timeRemaining / 60)}:
                  {String(timeRemaining % 60).padStart(2, "0")}
                </span>
              </div>
            </div>
          )}

          {/* Score */}
          <div className="bg-background/90 backdrop-blur-sm rounded-lg px-4 py-2 shadow-lg">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-yellow-500" />
              <span className="font-mono font-bold">
                {gameState.totalScore.toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Guess Map */}
      {!showingResult && (
        <GuessMap
          onPinPlaced={handlePinPlaced}
          onGuess={(lat, lng) => handleSubmitGuess(lat, lng)}
          disabled={submitting}
        />
      )}

      {/* Round Result Overlay */}
      {showingResult && roundResult && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-background rounded-lg shadow-2xl max-w-2xl w-full p-8 space-y-6">
            {/* Score display */}
            <div className="text-center">
              <div className="text-6xl font-bold text-primary mb-2 animate-in zoom-in duration-500">
                {roundResult.score.toLocaleString()}
              </div>
              <div className="text-muted-foreground">
                {roundResult.distanceKm.toFixed(2)} km away
              </div>
              {roundResult.correctCountry && (
                <div className="mt-2 text-green-600 font-semibold">
                  ✓ Correct Country!
                </div>
              )}
            </div>

            {/* Result map would go here */}
            <div className="bg-muted rounded-lg h-64 flex items-center justify-center text-muted-foreground">
              <p>Result map visualization (Coming soon)</p>
            </div>

            {/* Actions */}
            <div className="flex justify-center gap-4">
              <Button
                onClick={handleNextRound}
                size="lg"
                className="min-w-[200px]"
              >
                {gameState.status === "completed"
                  ? "View Summary"
                  : `Next Round (${gameState.currentRound + 1}/${gameState.settings.rounds})`}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Loading overlay */}
      {submitting && (
        <div className="absolute inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-background rounded-lg p-6 flex items-center gap-3">
            <Loader2 className="w-6 h-6 animate-spin" />
            <span>Calculating score...</span>
          </div>
        </div>
      )}
    </div>
  );
}
