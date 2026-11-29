import { describe, it, expect, beforeEach } from 'vitest';
import { getEffectiveTheme, getSavedTheme, saveTheme } from './theme';

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString();
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    }
  };
})();

Object.defineProperty(global, 'localStorage', {
  value: localStorageMock,
  writable: true,
});

// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: query === '(prefers-color-scheme: dark)',
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
  }),
});

describe('Theme System', () => {
  beforeEach(() => {
    localStorageMock.clear();
  });

  it('should default to dark theme', () => {
    const theme = getSavedTheme();
    expect(theme).toBe('dark');
  });

  it('should save and retrieve theme preference', () => {
    saveTheme('light');
    const theme = getSavedTheme();
    expect(theme).toBe('light');
  });

  it('should resolve system theme correctly', () => {
    const effective = getEffectiveTheme('system');
    expect(effective).toBe('dark'); // Based on our mock matchMedia
  });

  it('should return theme as-is for non-system values', () => {
    expect(getEffectiveTheme('dark')).toBe('dark');
    expect(getEffectiveTheme('light')).toBe('light');
  });
});
