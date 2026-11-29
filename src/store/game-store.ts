/**
 * Game State Store (Zustand)
 * Manages client-side game state during active play
 */

import { create } from "zustand";
import { GameMode, GameSettings, Coordinate, RoundResult, GameSummary } from "@/types";

export type GameStatus = "idle" | "loading" | "playing" | "round_complete" | "game_complete";

interface GameState {
  // Session
  gameId: string | null;
  mode: GameMode | null;
  settings: GameSettings | null;
  
  // Current round
  currentRoundId: string | null;
  currentRoundNumber: number;
  currentImageId: string | null;
  roundStartTime: number | null;
  
  // Guess
  guess: Coordinate | null;
  
  // Results
  currentRoundResult: RoundResult | null;
  allRoundResults: RoundResult[];
  gameSummary: GameSummary | null;
  
  // UI State
  status: GameStatus;
  error: string | null;
  
  // Actions
  startGame: (gameId: string, mode: GameMode, settings: GameSettings) => void;
  startRound: (roundId: string, roundNumber: number, imageId: string) => void;
  setGuess: (guess: Coordinate) => void;
  submitGuess: (result: RoundResult) => void;
  completeGame: (summary: GameSummary) => void;
  setError: (error: string) => void;
  reset: () => void;
}

export const useGameStore = create<GameState>((set) => ({
  // Initial state
  gameId: null,
  mode: null,
  settings: null,
  currentRoundId: null,
  currentRoundNumber: 0,
  currentImageId: null,
  roundStartTime: null,
  guess: null,
  currentRoundResult: null,
  allRoundResults: [],
  gameSummary: null,
  status: "idle",
  error: null,
  
  // Actions
  startGame: (gameId, mode, settings) =>
    set({
      gameId,
      mode,
      settings,
      status: "playing",
      error: null,
      allRoundResults: [],
      gameSummary: null,
    }),
  
  startRound: (roundId, roundNumber, imageId) =>
    set({
      currentRoundId: roundId,
      currentRoundNumber: roundNumber,
      currentImageId: imageId,
      roundStartTime: Date.now(),
      guess: null,
      currentRoundResult: null,
      status: "playing",
    }),
  
  setGuess: (guess) => set({ guess }),
  
  submitGuess: (result) =>
    set((state) => ({
      currentRoundResult: result,
      allRoundResults: [...state.allRoundResults, result],
      status: "round_complete",
    })),
  
  completeGame: (summary) =>
    set({
      gameSummary: summary,
      status: "game_complete",
    }),
  
  setError: (error) =>
    set({
      error,
      status: "idle",
    }),
  
  reset: () =>
    set({
      gameId: null,
      mode: null,
      settings: null,
      currentRoundId: null,
      currentRoundNumber: 0,
      currentImageId: null,
      roundStartTime: null,
      guess: null,
      currentRoundResult: null,
      allRoundResults: [],
      gameSummary: null,
      status: "idle",
      error: null,
    }),
}));
