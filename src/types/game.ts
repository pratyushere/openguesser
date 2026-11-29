/**
 * Game-specific types and enums
 */

import { z } from "zod";

// Game modes (all free, unlimited!)
export const GameModeSchema = z.enum([
  "classic", // Alias for 'moving'
  "moving", // Full controls (pan, zoom, move)
  "no-move", // No movement, but can pan and zoom
  "nmpz", // No Move, No Pan, No Zoom
  "streaks", // Country streak mode - guess country, continues until wrong
]);

export type GameMode = z.infer<typeof GameModeSchema>;

export const GameModeLabels: Record<GameMode, string> = {
  classic: "Classic (Moving)",
  moving: "Moving",
  "no-move": "No Move",
  nmpz: "NMPZ",
  streaks: "Country Streaks",
};

export const GameModeDescriptions: Record<GameMode, string> = {
  classic: "Full controls - pan, zoom, and move to adjacent images",
  moving: "Full controls - pan, zoom, and move to adjacent images",
  "no-move": "Pan and zoom allowed, but cannot move to adjacent images",
  nmpz: "No Move, No Pan, No Zoom - pure guessing with fixed view",
  streaks: "Guess the correct country. Keep your streak alive!",
};

// Game settings schema
export const GameSettingsSchema = z.object({
  rounds: z.number().int().min(1).max(20).default(5),
  timeLimit: z.number().int().min(0).max(600).default(0), // seconds, 0 = unlimited
  movementAllowed: z.boolean().default(true),
  panAllowed: z.boolean().default(true),
  zoomAllowed: z.boolean().default(true),
  
  // Filters
  countries: z.array(z.string()).optional(), // ISO codes
  excludeCountries: z.array(z.string()).optional(),
  continents: z.array(z.string()).optional(),
});

export type GameSettings = z.infer<typeof GameSettingsSchema>;

// Pin styles
export const PinColorSchema = z.enum([
  "green",   // Default - #22c55e
  "blue",    // #3b82f6
  "red",     // #ef4444
  "yellow",  // #eab308
  "purple",  // #a855f7
  "pink",    // #ec4899
  "orange",  // #f97316
  "cyan",    // #06b6d4
]);

export type PinColor = z.infer<typeof PinColorSchema>;

export const PinStyleSchema = z.enum([
  "default",  // Teardrop pin
  "circle",   // Simple circle
  "star",     // Star marker
  "diamond",  // Diamond shape
  "square",   // Square marker
  "heart",    // Heart shape
]);

export type PinStyle = z.infer<typeof PinStyleSchema>;

export const PIN_COLOR_VALUES: Record<PinColor, string> = {
  green: "#22c55e",
  blue: "#3b82f6",
  red: "#ef4444",
  yellow: "#eab308",
  purple: "#a855f7",
  pink: "#ec4899",
  orange: "#f97316",
  cyan: "#06b6d4",
};

// Profile pin preferences
export const ProfilePinPreferencesSchema = z.object({
  color: PinColorSchema.default("green"),
  style: PinStyleSchema.default("default"),
});

export type ProfilePinPreferences = z.infer<typeof ProfilePinPreferencesSchema>;

// Challenge link
export interface ChallengeLink {
  code: string;
  creatorId: string | null;
  gameSettings: GameSettings;
  locationIds: string[];
  playCount: number;
  createdAt: string;
}

// Daily challenge
export interface DailyChallenge {
  date: string; // YYYY-MM-DD
  locationIds: string[];
  seed: string;
  playCount: number;
}

// Game stats
export interface GameStats {
  userId: string;
  countryCode: string | null;
  mode: GameMode;
  gamesPlayed: number;
  roundsPlayed: number;
  totalScore: number;
  perfectGuesses: number;
  averageDistanceKm: number;
}

// Leaderboard entry
export interface LeaderboardEntry {
  rank: number;
  userId: string | null;
  username: string | null;
  score: number;
  timeTakenMs: number;
  createdAt: string;
}
