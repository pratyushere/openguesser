"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { MapillaryViewer } from "@/components/mapillary-viewer";
import { GuessMap } from "@/components/guess-map";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Trophy,
  Clock,
  Users,
  Loader2,
  Crown,
  Heart,
  Zap,
} from "lucide-react";
import { RealtimeChannel } from "@supabase/supabase-js";
import {
  MatchState,
  RealtimeEvent,
  RealtimeEventSchema,
  calculateTimeRemaining,
  calculateServerTimeOffset,
} from "@/types/multiplayer";

export default function MatchPage() {
  const params = useParams();
  const router = useRouter();
  const matchId = params.id as string;
  const supabase = createClient();

  const [matchState, setMatchState] = useState<MatchState | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    initializeMatch();

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
      }
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
    };
  }, [matchId]);

  const initializeMatch = async () => {
    try {
      // Get current user
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setCurrentUserId(user?.id || null);

      // Fetch match state
      await fetchMatchState();

      // Set up realtime
      setupRealtime();
    } catch (error) {
      console.error("Failed to initialize match:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMatchState = async () => {
    try {
      const response = await fetch(`/api/matches/${matchId}`);

      if (!response.ok) {
        throw new Error("Match not found");
      }

      const data = await response.json();

      const myPlayer = data.players.find(
        (p: any) => p.user_id === currentUserId
      );

      setMatchState({
        match: data.match,
        players: data.players,
        currentRound: data.current_round,
        myPlayer: myPlayer || null,
        leaderboard: data.players.map((p: any, idx: number) => ({
          user_id: p.user_id,
          username: p.profile.username,
          total_score: p.total_score,
          hp: p.hp,
          is_eliminated: p.is_eliminated,
          rank: idx + 1,
        })),
        guessCount: data.current_round?.guess_count || 0,
        hasGuessed: !!data.my_guess,
        roundResults: null,
        finalStandings: null,
        serverTimeOffset: 0,
      });

      // Start timer if round is active
      if (data.current_round && data.match.round_ends_at) {
        startTimer(data.match.round_ends_at, 0);
      }
    } catch (error) {
      console.error("Failed to fetch match state:", error);
      router.push("/rooms");
    }
  };

  const setupRealtime = () => {
    const channel = supabase.channel(`match:${matchId}`);

    // Subscribe to broadcast events
    channel
      .on("broadcast", { event: "match_event" }, (payload) => {
        try {
          const event = RealtimeEventSchema.parse(payload.payload);
          handleRealtimeEvent(event);
        } catch (error) {
          console.error("Invalid realtime event:", error);
        }
      })
      .subscribe();

    channelRef.current = channel;
  };

  const handleRealtimeEvent = (event: RealtimeEvent) => {
    console.log("Realtime event:", event);

    switch (event.type) {
      case "ROUND_START":
        handleRoundStart(event.payload);
        break;
      case "GUESS_SUBMITTED":
        handleGuessSubmitted(event.payload);
        break;
      case "ROUND_END":
        handleRoundEnd(event.payload);
        break;
      case "MATCH_COMPLETE":
        handleMatchComplete(event.payload);
        break;
    }
  };

  const handleRoundStart = (payload: any) => {
    // Calculate server time offset for clock sync
    const offset = calculateServerTimeOffset(payload.server_time);

    setMatchState((prev) => {
      if (!prev) return prev;

      return {
        ...prev,
        currentRound: {
          id: payload.round_id,
          match_id: matchId,
          round_number: payload.round_number,
          location_id: payload.location_id,
          started_at: payload.started_at,
          ends_at: payload.ends_at,
          ended_at: null,
          all_guessed: false,
          guess_count: 0,
        },
        guessCount: 0,
        hasGuessed: false,
        roundResults: null,
        serverTimeOffset: offset,
      };
    });

    // Start timer
    if (payload.ends_at) {
      startTimer(payload.ends_at, offset);
    }
  };

  const handleGuessSubmitted = (payload: any) => {
    setMatchState((prev) => {
      if (!prev) return prev;

      return {
        ...prev,
        guessCount: payload.guess_count,
      };
    });
  };

  const handleRoundEnd = (payload: any) => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    setMatchState((prev) => {
      if (!prev) return prev;

      return {
        ...prev,
        roundResults: {
          round_number: payload.round_number,
          actual_location: payload.actual_location,
          guesses: payload.guesses,
          duel_damage: payload.duel_damage,
        },
        leaderboard: payload.leaderboard,
        // Update player HP if duel
        players: prev.players.map((p) => {
          const updated = payload.leaderboard.find(
            (l: any) => l.user_id === p.user_id
          );
          if (updated && updated.hp !== undefined) {
            return { ...p, hp: updated.hp, is_eliminated: updated.is_eliminated };
          }
          return p;
        }),
      };
    });
  };

  const handleMatchComplete = (payload: any) => {
    setMatchState((prev) => {
      if (!prev) return prev;

      return {
        ...prev,
        finalStandings: payload.standings,
        match: {
          ...prev.match,
          status: "completed",
        },
      };
    });
  };

  const startTimer = (endsAt: string, offset: number) => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
    }

    const updateTimer = () => {
      const remaining = calculateTimeRemaining(endsAt, offset);
      setTimeRemaining(remaining);

      if (remaining !== null && remaining <= 0) {
        if (timerIntervalRef.current) {
          clearInterval(timerIntervalRef.current);
          timerIntervalRef.current = null;
        }
      }
    };

    updateTimer();
    timerIntervalRef.current = setInterval(updateTimer, 100);
  };

  const handleSubmitGuess = async (lat: number, lng: number) => {
    if (!matchState || submitting || matchState.hasGuessed) return;

    setSubmitting(true);

    try {
      const timeTaken = matchState.currentRound?.started_at
        ? Date.now() - new Date(matchState.currentRound.started_at).getTime()
        : 0;

      const response = await fetch(`/api/matches/${matchId}/guess`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lat,
          lng,
          timeTakenMs: timeTaken,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to submit guess");
      }

      const result = await response.json();

      // Mark as guessed
      setMatchState((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          hasGuessed: true,
          guessCount: result.guess_count,
        };
      });

      // Broadcast guess submitted
      if (channelRef.current) {
        channelRef.current.send({
          type: "broadcast",
          event: "match_event",
          payload: {
            type: "GUESS_SUBMITTED",
            payload: {
              match_id: matchId,
              round_number: matchState.currentRound?.round_number || 1,
              user_id: currentUserId,
              username: matchState.myPlayer?.profile?.username || "Guest",
              guess_count: result.guess_count,
              player_count: result.player_count,
            },
          },
        });
      }

      // Check if all guessed - trigger round end
      if (result.guess_count >= result.player_count) {
        // Server will handle end automatically
        setTimeout(() => fetchMatchState(), 500);
      }
    } catch (error) {
      console.error("Failed to submit guess:", error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleNextRound = async () => {
    try {
      const response = await fetch(`/api/matches/${matchId}/next-round`, {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Failed to start next round");
      }

      const data = await response.json();

      if (data.completed) {
        // Match completed
        await fetchMatchState();
        return;
      }

      // Broadcast round start
      if (channelRef.current) {
        channelRef.current.send({
          type: "broadcast",
          event: "match_event",
          payload: {
            type: "ROUND_START",
            payload: data,
          },
        });
      }

      // Update local state
      handleRoundStart(data);
    } catch (error) {
      console.error("Failed to start next round:", error);
    }
  };

  const handleRematch = () => {
    // Return to lobby
    if (matchState?.match.room_id) {
      const roomCode = matchState.match.room_id; // This should be code, not ID
      // TODO: Get room code from room_id
      router.push("/rooms");
    } else {
      router.push("/rooms");
    }
  };

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!matchState) {
    return (
      <div className="h-screen flex flex-col items-center justify-center gap-4">
        <p>Match not found</p>
        <Button onClick={() => router.push("/rooms")}>Back to Rooms</Button>
      </div>
    );
  }

  const isParty = matchState.match.match_type === "party";
  const isDuel = matchState.match.match_type === "duel";
  const isHost =
    matchState.match.room_id && matchState.players[0]?.user_id === currentUserId;

  // Show final standings
  if (matchState.finalStandings) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-background to-muted/20 flex items-center justify-center p-4">
        <div className="max-w-2xl w-full bg-card border rounded-lg p-8">
          <div className="text-center mb-8">
            <Trophy className="w-16 h-16 mx-auto mb-4 text-yellow-500" />
            <h1 className="text-4xl font-bold mb-2">Match Complete!</h1>
            <p className="text-muted-foreground">Final Standings</p>
          </div>

          <div className="space-y-3 mb-8">
            {matchState.finalStandings.map((standing, idx) => (
              <div
                key={standing.user_id}
                className={`flex items-center justify-between p-4 rounded-lg ${
                  idx === 0
                    ? "bg-yellow-500/10 border-2 border-yellow-500"
                    : "bg-muted/30"
                }`}
              >
                <div className="flex items-center gap-4">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${
                      idx === 0
                        ? "bg-yellow-500 text-yellow-900"
                        : idx === 1
                        ? "bg-gray-400 text-gray-900"
                        : idx === 2
                        ? "bg-orange-500 text-orange-900"
                        : "bg-muted"
                    }`}
                  >
                    {standing.placement}
                  </div>
                  <div>
                    <div className="font-semibold flex items-center gap-2">
                      {standing.username}
                      {idx === 0 && <Crown className="w-4 h-4 text-yellow-500" />}
                    </div>
                    {isDuel && standing.hp !== undefined && (
                      <div className="text-sm text-muted-foreground flex items-center gap-1">
                        <Heart className="w-3 h-3" />
                        {standing.hp} HP
                      </div>
                    )}
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-2xl font-bold">
                    {standing.total_score.toLocaleString()}
                  </div>
                  <div className="text-xs text-muted-foreground">points</div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-4">
            <Button onClick={handleRematch} className="flex-1" size="lg">
              Back to Lobby
            </Button>
            <Button
              onClick={() => router.push("/rooms")}
              variant="outline"
              className="flex-1"
              size="lg"
            >
              New Game
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Show round results
  if (matchState.roundResults) {
    const myGuess = matchState.roundResults.guesses.find(
      (g) => g.user_id === currentUserId
    );

    return (
      <div className="h-screen flex flex-col">
        <div className="flex-1 relative">
          {/* Results map showing all pins */}
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="max-w-4xl w-full bg-card rounded-lg p-8">
              <h2 className="text-3xl font-bold mb-6 text-center">
                Round {matchState.roundResults.round_number} Results
              </h2>

              {/* Your score */}
              {myGuess && (
                <div className="text-center mb-8">
                  <div className="text-6xl font-bold text-primary mb-2">
                    {myGuess.score.toLocaleString()}
                  </div>
                  <div className="text-muted-foreground">
                    {myGuess.distance_km.toFixed(2)} km away
                  </div>
                </div>
              )}

              {/* Duel damage */}
              {isDuel && matchState.roundResults.duel_damage && (
                <div className="mb-6 p-4 bg-destructive/10 rounded-lg text-center">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <Zap className="w-5 h-5 text-destructive" />
                    <span className="font-bold">
                      {matchState.roundResults.duel_damage.damage} Damage!
                    </span>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {matchState.roundResults.duel_damage.multiplier}x multiplier
                  </div>
                  {matchState.roundResults.duel_damage.eliminated && (
                    <div className="mt-2 text-destructive font-bold">
                      Player Eliminated!
                    </div>
                  )}
                </div>
              )}

              {/* Leaderboard */}
              <div className="space-y-2 mb-6">
                {matchState.leaderboard.map((entry, idx) => (
                  <div
                    key={entry.user_id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/30"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 font-bold">{entry.rank}</div>
                      <div>
                        <div className="font-semibold">{entry.username}</div>
                        {isDuel && entry.hp !== undefined && (
                          <div className="text-sm flex items-center gap-1">
                            <Heart
                              className={`w-3 h-3 ${
                                entry.hp > 0 ? "text-red-500" : "text-gray-500"
                              }`}
                            />
                            {entry.hp} HP
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="font-mono font-bold">
                      {entry.total_score.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>

              {/* Next round button (host only) */}
              {isHost && (
                <Button onClick={handleNextRound} size="lg" className="w-full">
                  Next Round
                </Button>
              )}
              {!isHost && (
                <div className="text-center text-muted-foreground">
                  Waiting for host to start next round...
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Active round - gameplay
  return (
    <div className="relative h-screen w-screen overflow-hidden">
      {/* Mapillary Viewer */}
      {matchState.currentRound && (
        <MapillaryViewer
          imageId={matchState.currentRound.location?.mapillary_image_id || ""}
          canMove={true}
          canPan={true}
          canZoom={true}
        />
      )}

      {/* Top HUD */}
      <div className="absolute top-0 left-0 right-0 z-30 bg-gradient-to-b from-black/50 to-transparent p-4">
        <div className="container mx-auto flex items-center justify-between">
          {/* Round info */}
          <div className="bg-background/90 backdrop-blur-sm rounded-lg px-4 py-2 shadow-lg">
            <div className="text-sm font-medium">
              Round {matchState.match.current_round_number}
            </div>
          </div>

          {/* Timer */}
          {timeRemaining !== null && (
            <div
              className={`bg-background/90 backdrop-blur-sm rounded-lg px-4 py-2 shadow-lg ${
                timeRemaining < 10000 ? "animate-pulse text-destructive" : ""
              }`}
            >
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                <span className="font-mono font-medium">
                  {Math.floor(timeRemaining / 1000)}s
                </span>
              </div>
            </div>
          )}

          {/* Players guessed */}
          <div className="bg-background/90 backdrop-blur-sm rounded-lg px-4 py-2 shadow-lg">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              <span>
                {matchState.guessCount} / {matchState.players.length}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Guess Map */}
      {!matchState.hasGuessed && (
        <GuessMap onGuess={handleSubmitGuess} disabled={submitting} />
      )}

      {/* Waiting for others */}
      {matchState.hasGuessed && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40">
          <div className="bg-background/90 backdrop-blur-sm rounded-lg px-6 py-3 shadow-lg">
            <div className="flex items-center gap-3">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
              <span className="font-medium">
                Waiting for other players... ({matchState.guessCount}/
                {matchState.players.length})
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
