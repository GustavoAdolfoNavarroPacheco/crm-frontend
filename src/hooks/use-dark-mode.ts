import { useEffect, useState } from 'react';

/**
 * Read-only observer of the app's real theme state (set by ThemeToggle on
 * document.documentElement). Used by consumers that need the current theme
 * but must not own/write it themselves (e.g. Sonner's theme prop).
 */
export function useIsDarkMode(): boolean {
  const [isDark, setIsDark] = useState(
    () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );

  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => {
      setIsDark(root.classList.contains('dark'));
    });
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  return isDark;
}
