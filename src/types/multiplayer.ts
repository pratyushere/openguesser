/**
 * Multiplayer match types and event schemas
 */

import { z } from "zod";

// ============================================================================
// MATCH TYPES
// ============================================================================

export const MatchTypeSchema = z.enum(["party", "duel", "team", "battle_royale"]);
export type MatchType = z.infer<typeof MatchTypeSchema>;

export const MatchStatusSchema = z.enum(["waiting", "in_progress", "completed", "abandoned"]);
export type MatchStatus = z.infer<typeof MatchStatusSchema>;

export interface Match {
  id: string;
  match_type: MatchType;
  room_id: string | null;
  current_round_number: number;
  round_started_at: string | null;
  round_ends_at: string | null;
  status: MatchStatus;
  created_at: string;
}

export interface MatchPlayer {
  id: string;
  match_id: string;
  user_id: string;
  placement: number | null;
  total_score: number;
  is_eliminated: boolean;
  disconnected_at: string | null;
  rejoined_at: string | null;
  hp: number;
  damage_dealt: number;
  damage_taken: number;
  joined_at: string;
  finished_at: string | null;
}

export interface MatchRound {
  id: string;
  match_id: string;
  round_number: number;
  location_id: string;
  started_at: string;
  ends_at: string | null;
  ended_at: string | null;
  all_guessed: boolean;
  guess_count: number;
}

export interface MatchGuess {
  id: string;
  match_id: string;
  round_id: string;
  user_id: string;
  lat: number;
  lng: number;
  distance_km: number;
  distance_meters: number;
  score: number;
  time_taken_ms: number;
  guessed_at: string;
  revealed_at: string | null;
}

// ============================================================================
// REALTIME EVENT SCHEMAS
// All events sent over Supabase Realtime channels
// ============================================================================

// MATCH_START: Broadcast when match begins
export const MatchStartEventSchema = z.object({
  type: z.literal("MATCH_START"),
  payload: z.object({
    match_id: z.string().uuid(),
    match_type: MatchTypeSchema,
    player_count: z.number(),
    rounds: z.number(),
  }),
});
export type MatchStartEvent = z.infer<typeof MatchStartEventSchema>;

// ROUND_START: Server broadcasts round start with authoritative time
export const RoundStartEventSchema = z.object({
  type: z.literal("ROUND_START"),
  payload: z.object({
    match_id: z.string().uuid(),
    round_number: z.number(),
    round_id: z.string().uuid(),
    location_id: z.string().uuid(),
    mapillary_image_id: z.string(),
    started_at: z.string(), // ISO timestamp
    ends_at: z.string().nullable(), // ISO timestamp or null for unlimited
    server_time: z.string(), // Current server time for clock sync
  }),
});
export type RoundStartEvent = z.infer<typeof RoundStartEventSchema>;

// GUESS_SUBMITTED: Player notifies others they've guessed (no location revealed)
export const GuessSubmittedEventSchema = z.object({
  type: z.literal("GUESS_SUBMITTED"),
  payload: z.object({
    match_id: z.string().uuid(),
    round_number: z.number(),
    user_id: z.string().uuid(),
    username: z.string(),
    guess_count: z.number(), // Total guesses so far
    player_count: z.number(), // Total players
  }),
});
export type GuessSubmittedEvent = z.infer<typeof GuessSubmittedEventSchema>;

// ROUND_END: Server reveals all guesses and scores
export const RoundEndEventSchema = z.object({
  type: z.literal("ROUND_END"),
  payload: z.object({
    match_id: z.string().uuid(),
    round_number: z.number(),
    actual_location: z.object({
      lat: z.number(),
      lng: z.number(),
      country_code: z.string(),
    }),
    guesses: z.array(
      z.object({
        user_id: z.string().uuid(),
        username: z.string(),
        lat: z.number(),
        lng: z.number(),
        distance_km: z.number(),
        score: z.number(),
        time_taken_ms: z.number(),
      })
    ),
    leaderboard: z.array(
      z.object({
        user_id: z.string().uuid(),
        username: z.string(),
        total_score: z.number(),
        hp: z.number().optional(), // For duels
        is_eliminated: z.boolean().optional(),
        rank: z.number(),
      })
    ),
    duel_damage: z
      .object({
        loser_id: z.string().uuid(),
        winner_id: z.string().uuid(),
        damage: z.number(),
        multiplier: z.number(),
        eliminated: z.boolean(),
      })
      .optional(),
  }),
});
export type RoundEndEvent = z.infer<typeof RoundEndEventSchema>;

// MATCH_COMPLETE: Final standings
export const MatchCompleteEventSchema = z.object({
  type: z.literal("MATCH_COMPLETE"),
  payload: z.object({
    match_id: z.string().uuid(),
    standings: z.array(
      z.object({
        user_id: z.string().uuid(),
        username: z.string(),
        placement: z.number(),
        total_score: z.number(),
        hp: z.number().optional(),
      })
    ),
  }),
});
export type MatchCompleteEvent = z.infer<typeof MatchCompleteEventSchema>;

// PLAYER_DISCONNECTED: Player lost connection
export const PlayerDisconnectedEventSchema = z.object({
  type: z.literal("PLAYER_DISCONNECTED"),
  payload: z.object({
    match_id: z.string().uuid(),
    user_id: z.string().uuid(),
    username: z.string(),
    grace_period_seconds: z.number(),
  }),
});
export type PlayerDisconnectedEvent = z.infer<typeof PlayerDisconnectedEventSchema>;

// PLAYER_RECONNECTED: Player reconnected
export const PlayerReconnectedEventSchema = z.object({
  type: z.literal("PLAYER_RECONNECTED"),
  payload: z.object({
    match_id: z.string().uuid(),
    user_id: z.string().uuid(),
    username: z.string(),
  }),
});
export type PlayerReconnectedEvent = z.infer<typeof PlayerReconnectedEventSchema>;

// Union type for all events
export const RealtimeEventSchema = z.discriminatedUnion("type", [
  MatchStartEventSchema,
  RoundStartEventSchema,
  GuessSubmittedEventSchema,
  RoundEndEventSchema,
  MatchCompleteEventSchema,
  PlayerDisconnectedEventSchema,
  PlayerReconnectedEventSchema,
]);

export type RealtimeEvent = z.infer<typeof RealtimeEventSchema>;

// ============================================================================
// API REQUEST/RESPONSE TYPES
// ============================================================================

export const SubmitGuessSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  timeTakenMs: z.number().int().min(0),
});
export type SubmitGuessInput = z.infer<typeof SubmitGuessSchema>;

export interface SubmitGuessResponse {
  guess_id: string;
  score: number;
  distance_km: number;
  guess_count: number;
  player_count: number;
}

export interface StartMatchResponse {
  match_id: string;
  match_type: MatchType;
  player_count: number;
  first_round: {
    round_number: number;
    round_id: string;
    location_id: string;
    mapillary_image_id: string;
    started_at: string;
    ends_at: string | null;
    server_time: string;
  };
}

// ============================================================================
// CLIENT STATE MANAGEMENT
// ============================================================================

export interface MatchState {
  match: Match;
  players: MatchPlayer[];
  currentRound: MatchRound | null;
  myPlayer: MatchPlayer | null;
  leaderboard: Array<{
    user_id: string;
    username: string;
    total_score: number;
    hp?: number;
    is_eliminated?: boolean;
    rank: number;
  }>;
  guessCount: number;
  hasGuessed: boolean;
  roundResults: {
    round_number: number;
    actual_location: {
      lat: number;
      lng: number;
      country_code: string;
    };
    guesses: Array<{
      user_id: string;
      username: string;
      lat: number;
      lng: number;
      distance_km: number;
      score: number;
      time_taken_ms: number;
    }>;
    duel_damage?: {
      loser_id: string;
      winner_id: string;
      damage: number;
      multiplier: number;
      eliminated: boolean;
    };
  } | null;
  finalStandings: Array<{
    user_id: string;
    username: string;
    placement: number;
    total_score: number;
    hp?: number;
  }> | null;
  serverTimeOffset: number; // Client time - server time (ms)
}

// ============================================================================
// HELPERS
// ============================================================================

/**
 * Calculate time remaining from server timestamp
 * Compensates for client/server clock drift
 */
export function calculateTimeRemaining(
  endsAt: string | null,
  serverTimeOffset: number
): number | null {
  if (!endsAt) return null;

  const endsAtTime = new Date(endsAt).getTime();
  const clientTime = Date.now();
  const serverTime = clientTime - serverTimeOffset;

  return Math.max(0, endsAtTime - serverTime);
}

/**
 * Calculate server time offset for clock sync
 */
export function calculateServerTimeOffset(serverTime: string): number {
  const serverMs = new Date(serverTime).getTime();
  const clientMs = Date.now();
  return clientMs - serverMs;
}
