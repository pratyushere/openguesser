/**
 * Theme initialization script
 * Must be injected in <head> before page renders to prevent flash
 */

export function ThemeScript() {
  const themeScript = `
    (function() {
      const theme = localStorage.getItem('openguessr-theme') || 'dark';
      const root = document.documentElement;
      
      if (theme === 'system') {
        const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        root.classList.add(isDark ? 'dark' : 'light');
      } else {
        root.classList.add(theme);
      }
    })();
  `;

  return (
    <script
      dangerouslySetInnerHTML={{ __html: themeScript }}
      suppressHydrationWarning
    />
  );
}
