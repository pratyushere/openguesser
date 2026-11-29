import { useEffect } from 'react';

export interface KeyboardShortcut {
  key: string;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  handler: () => void;
  description: string;
  disabled?: boolean;
}

export function useKeyboardShortcuts(shortcuts: KeyboardShortcut[]) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Ignore if user is typing in an input, textarea, or contenteditable
      const target = event.target as HTMLElement;
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable
      ) {
        return;
      }

      // Find matching shortcut
      const shortcut = shortcuts.find(s => {
        if (s.disabled) return false;
        
        return (
          s.key.toLowerCase() === event.key.toLowerCase() &&
          !!s.ctrlKey === event.ctrlKey &&
          !!s.shiftKey === event.shiftKey &&
          !!s.altKey === event.altKey &&
          !!s.metaKey === event.metaKey
        );
      });

      if (shortcut) {
        event.preventDefault();
        shortcut.handler();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shortcuts]);
}

// Common game shortcuts
export const GAME_SHORTCUTS = {
  GUESS: {
    key: ' ', // Space
    description: 'Make a guess',
  },
  TOGGLE_MAP: {
    key: 'm',
    description: 'Toggle map size',
  },
  NEXT_ROUND: {
    key: 'Enter',
    description: 'Continue to next round',
  },
  TOGGLE_FULLSCREEN: {
    key: 'f',
    description: 'Toggle fullscreen',
  },
  HELP: {
    key: '?',
    shiftKey: true,
    description: 'Show keyboard shortcuts',
  },
} as const;
