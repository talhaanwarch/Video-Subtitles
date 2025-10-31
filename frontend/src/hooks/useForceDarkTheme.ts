import { useEffect } from 'react';
import { useTheme } from 'next-themes';

/**
 * Hook to force dark theme on a page component.
 * Ensures the page is always displayed in dark theme regardless of system preferences.
 */
export const useForceDarkTheme = () => {
  const { setTheme } = useTheme();

  useEffect(() => {
    setTheme('dark');
  }, [setTheme]);
};

