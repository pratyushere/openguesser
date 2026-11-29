/**
 * Theme management - Dark mode by default
 * Supports: dark (default), light, system
 */

export type Theme = 'dark' | 'light' | 'system';

const THEME_STORAGE_KEY = 'openguessr-theme';

/**
 * Get the effective theme (resolving 'system' to actual theme)
 */
export function getEffectiveTheme(theme: Theme): 'dark' | 'light' {
  if (theme === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return theme;
}

/**
 * Apply theme to document
 */
export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  const effective = getEffectiveTheme(theme);
  
  // Remove both classes first
  root.classList.remove('light', 'dark');
  
  // Add the effective theme class
  root.classList.add(effective);
  
  // Update meta theme-color for mobile browsers
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute(
      'content',
      effective === 'dark' ? '#0a0a0a' : '#ffffff'
    );
  }
}

/**
 * Get saved theme preference, defaulting to dark
 */
export function getSavedTheme(): Theme {
  if (typeof window === 'undefined') return 'dark';
  
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'light' || saved === 'dark' || saved === 'system') {
    return saved;
  }
  
  return 'dark'; // Default to dark mode
}

/**
 * Save theme preference
 */
export function saveTheme(theme: Theme) {
  if (typeof window === 'undefined') return;
  
  localStorage.setItem(THEME_STORAGE_KEY, theme);
  applyTheme(theme);
}

/**
 * Initialize theme on app load
 */
export function initializeTheme() {
  const theme = getSavedTheme();
  applyTheme(theme);
  
  // Listen for system theme changes if using 'system'
  if (theme === 'system') {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener('change', () => {
      applyTheme('system');
    });
  }
}

/**
 * Cycle through themes: dark -> light -> system -> dark
 */
export function cycleTheme(): Theme {
  const current = getSavedTheme();
  const next: Theme = current === 'dark' ? 'light' : current === 'light' ? 'system' : 'dark';
  saveTheme(next);
  return next;
}
