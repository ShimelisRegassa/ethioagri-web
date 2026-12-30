'use client';

import React, { useEffect } from 'react';

const LEGACY_STORAGE_KEY = 'ethioagri_theme';

function syncDeviceTheme(isDark: boolean) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', isDark);
  root.style.colorScheme = isDark ? 'dark' : 'light';
}

/**
 * Automatically mirrors the user's OS/browser color scheme (light or dark)
 * without requiring or exposing a manual theme toggle.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    try {
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }

    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    syncDeviceTheme(mq.matches);

    const onChange = (e: MediaQueryListEvent) => syncDeviceTheme(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return <>{children}</>;
}
