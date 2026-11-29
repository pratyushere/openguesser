import { z } from "zod";

// ============================================================================
// SHARED TYPES - Core domain models
// ============================================================================

// Coordinate validation
export const CoordinateSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export type Coordinate = z.infer<typeof CoordinateSchema>;

// Game modes
export const GameModeSchema = z.enum(["classic", "country-streak", "time-trial"]);
export type GameMode = z.infer<typeof GameModeSchema>;

// Game settings (all optional, server provides defaults)
export const GameSettingsSchema = z.object({
  rounds: z.number().int().min(1).max(10).default(5),
  timeLimit: z.number().int().min(0).max(600).default(0), // 0 = no limit, in seconds
  movementAllowed: z.boolean().default(true),
  panAllowed: z.boolean().default(true),
  zoomAllowed: z.boolean().default(true),
});

export type GameSettings = z.infer<typeof GameSettingsSchema>;

// Round result (what the client sends after guessing)
export const GuessSubmissionSchema = z.object({
  roundId: z.string().uuid(),
  guess: CoordinateSchema,
  timeSpent: z.number().int().min(0), // milliseconds
});

export type GuessSubmission = z.infer<typeof GuessSubmissionSchema>;

// Round result (what the server returns after scoring)
export const RoundResultSchema = z.object({
  roundId: z.string().uuid(),
  guess: CoordinateSchema,
  actual: CoordinateSchema,
  distanceMeters: z.number(),
  score: z.number().int().min(0).max(5000),
  timeSpent: z.number().int(),
  country: z.string().nullable(),
  correctCountry: z.boolean(),
});

export type RoundResult = z.infer<typeof RoundResultSchema>;

// Game state
export const GameStateSchema = z.enum([
  "waiting",
  "in_progress",
  "round_complete",
  "game_complete",
]);

export type GameState = z.infer<typeof GameStateSchema>;

// Full game summary
export const GameSummarySchema = z.object({
  gameId: z.string().uuid(),
  mode: GameModeSchema,
  settings: GameSettingsSchema,
  rounds: z.array(RoundResultSchema),
  totalScore: z.number().int(),
  totalTimeSpent: z.number().int(),
  averageDistanceMeters: z.number(),
  perfectRounds: z.number().int(),
});

export type GameSummary = z.infer<typeof GameSummarySchema>;

// Map location (for location pools)
export const MapLocationSchema = z.object({
  id: z.string(),
  coordinate: CoordinateSchema,
  imageId: z.string(), // Mapillary image ID
  country: z.string().nullable(),
  difficulty: z.enum(["easy", "medium", "hard"]).optional(),
});

export type MapLocation = z.infer<typeof MapLocationSchema>;

// Custom map metadata
export const CustomMapSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  isPublic: z.boolean().default(false),
  creatorId: z.string().uuid(),
  locationCount: z.number().int().min(1),
  createdAt: z.string().datetime(),
});

export type CustomMap = z.infer<typeof CustomMapSchema>;

// Room state (for multiplayer)
export const RoomStateSchema = z.enum([
  "lobby",
  "in_game",
  "round_results",
  "final_results",
]);

export type RoomState = z.infer<typeof RoomStateSchema>;

// Player in a room
export const RoomPlayerSchema = z.object({
  userId: z.string().uuid(),
  username: z.string(),
  isReady: z.boolean(),
  isHost: z.boolean(),
  score: z.number().int().default(0),
});

export type RoomPlayer = z.infer<typeof RoomPlayerSchema>;

// ============================================================================
// API TYPES - Request/response shapes
// ============================================================================

// Create game request
export const CreateGameRequestSchema = z.object({
  mode: GameModeSchema,
  settings: GameSettingsSchema.partial(),
  customMapId: z.string().uuid().optional(),
});

export type CreateGameRequest = z.infer<typeof CreateGameRequestSchema>;

// Create game response
export const CreateGameResponseSchema = z.object({
  gameId: z.string().uuid(),
  firstRoundId: z.string().uuid(),
  imageId: z.string(),
  settings: GameSettingsSchema,
});

export type CreateGameResponse = z.infer<typeof CreateGameResponseSchema>;

// Submit guess request = GuessSubmission (reuse)

// Submit guess response
export const SubmitGuessResponseSchema = z.object({
  result: RoundResultSchema,
  gameState: GameStateSchema,
  nextRoundId: z.string().uuid().nullable(),
  nextImageId: z.string().nullable(),
  gameSummary: GameSummarySchema.nullable(), // only on game_complete
});

export type SubmitGuessResponse = z.infer<typeof SubmitGuessResponseSchema>;

// ============================================================================
// CLIENT STATE TYPES - Zustand stores
// ============================================================================

export interface GameStore {
  // Current game
  gameId: string | null;
  mode: GameMode | null;
  settings: GameSettings | null;
  currentRoundId: string | null;
  currentImageId: string | null;
  roundNumber: number;
  
  // Round state
  guess: Coordinate | null;
  startTime: number | null;
  
  // Results
  roundResults: RoundResult[];
  gameSummary: GameSummary | null;
  
  // UI state
  gameState: GameState;
  isLoading: boolean;
  error: string | null;
  
  // Actions
  startGame: (request: CreateGameRequest) => Promise<void>;
  setGuess: (guess: Coordinate) => void;
  submitGuess: () => Promise<void>;
  nextRound: () => void;
  resetGame: () => void;
}

export interface UIStore {
  // Map interaction
  isMapExpanded: boolean;
  showMapCursor: boolean;
  
  // Modals
  showSettings: boolean;
  showResults: boolean;
  showLeaderboard: boolean;
  
  // Actions
  toggleMapExpanded: () => void;
  setShowMapCursor: (show: boolean) => void;
  setShowSettings: (show: boolean) => void;
  setShowResults: (show: boolean) => void;
  setShowLeaderboard: (show: boolean) => void;
}
