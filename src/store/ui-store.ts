/**
 * UI State Store (Zustand)
 * Manages UI-only state like modals, expanded views, etc.
 */

import { create } from "zustand";

interface UIState {
  // Map state
  isMapExpanded: boolean;
  showMapCursor: boolean;
  
  // Modal states
  showSettings: boolean;
  showResults: boolean;
  showLeaderboard: boolean;
  showGameMenu: boolean;
  
  // Actions
  setMapExpanded: (expanded: boolean) => void;
  toggleMapExpanded: () => void;
  setShowMapCursor: (show: boolean) => void;
  
  setShowSettings: (show: boolean) => void;
  setShowResults: (show: boolean) => void;
  setShowLeaderboard: (show: boolean) => void;
  setShowGameMenu: (show: boolean) => void;
  
  closeAllModals: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  // Initial state
  isMapExpanded: false,
  showMapCursor: false,
  showSettings: false,
  showResults: false,
  showLeaderboard: false,
  showGameMenu: false,
  
  // Actions
  setMapExpanded: (expanded) => set({ isMapExpanded: expanded }),
  
  toggleMapExpanded: () =>
    set((state) => ({ isMapExpanded: !state.isMapExpanded })),
  
  setShowMapCursor: (show) => set({ showMapCursor: show }),
  
  setShowSettings: (show) => set({ showSettings: show }),
  
  setShowResults: (show) => set({ showResults: show }),
  
  setShowLeaderboard: (show) => set({ showLeaderboard: show }),
  
  setShowGameMenu: (show) => set({ showGameMenu: show }),
  
  closeAllModals: () =>
    set({
      showSettings: false,
      showResults: false,
      showLeaderboard: false,
      showGameMenu: false,
    }),
}));
