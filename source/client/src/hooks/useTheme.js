import { useEffect, useState } from 'react';

const STORAGE_KEY = 'anon_theme';

function readTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    /* localStorage unavailable */
  }
  return 'dark'; // dark mode is the default
}

function applyTheme(theme) {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme; // native scrollbars/inputs follow the theme
}

/**
 * Theme state backed by localStorage, applied to <html> as a `dark` class.
 * Defaults to dark when no preference has been saved.
 */
export function useTheme() {
  const [theme, setTheme] = useState(readTheme);

  useEffect(() => {
    applyTheme(theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  return {
    theme,
    isDark: theme === 'dark',
    toggleTheme: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
  };
}

// Apply the stored/default theme before React renders to avoid a flash.
export function initTheme() {
  applyTheme(readTheme());
}
