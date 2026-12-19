import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { KitProvider, type ColorScheme } from '@/lib/kit';

export type NexisSchemeMode = ColorScheme | 'system';

const THEME_STORAGE_KEY = 'nexis_theme_scheme_v1';

interface NexisThemeContextValue {
  schemeMode: NexisSchemeMode;
  resolvedScheme: ColorScheme;
  setSchemeMode: (mode: NexisSchemeMode) => void;
  toggleScheme: () => void;
}

const NexisThemeContext = createContext<NexisThemeContextValue | null>(null);

const NEXIS_COLORS = {
  dark: {
    background: '#05080F',
    foreground: '#F8FAFC',
    card: '#0D1322',
    cardForeground: '#F8FAFC',
    popover: '#121A2E',
    muted: '#131C30',
    mutedForeground: '#94A3B8',
    border: '#1E293B',
    input: '#111829',
    primary: '#38BDF8',
    primaryForeground: '#031320',
    secondary: '#152036',
    secondaryForeground: '#E2E8F0',
    accent: '#0EA5E9',
    accentForeground: '#FFFFFF',
    success: '#10B981',
    warning: '#F59E0B',
    danger: '#EF4444',
    dangerForeground: '#FFFFFF',
    ring: '#38BDF8',
    overlay: 'rgba(2, 6, 15, 0.72)',
  },
  light: {
    background: '#F4F7FB',
    foreground: '#0F172A',
    card: '#FFFFFF',
    cardForeground: '#0F172A',
    popover: '#FFFFFF',
    muted: '#E8EEF7',
    mutedForeground: '#475569',
    border: '#D7E2F0',
    input: '#EEF3FA',
    primary: '#0284C7',
    primaryForeground: '#FFFFFF',
    secondary: '#E2EBF6',
    secondaryForeground: '#0F172A',
    accent: '#0284C7',
    accentForeground: '#FFFFFF',
    success: '#059669',
    warning: '#D97706',
    danger: '#DC2626',
    dangerForeground: '#FFFFFF',
    ring: '#0284C7',
    overlay: 'rgba(15, 23, 42, 0.48)',
  },
};

export function AppTheme({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [schemeMode, setSchemeState] = useState<NexisSchemeMode>('dark');

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((val) => {
        if (val === 'dark' || val === 'light' || val === 'system') {
          setSchemeState(val);
        }
      })
      .catch(() => {});
  }, []);

  const setSchemeMode = useCallback((mode: NexisSchemeMode) => {
    setSchemeState(mode);
    AsyncStorage.setItem(THEME_STORAGE_KEY, mode).catch(() => {});
  }, []);

  const resolvedScheme: ColorScheme =
    schemeMode === 'system' ? (system === 'light' ? 'light' : 'dark') : schemeMode;

  const toggleScheme = useCallback(() => {
    setSchemeMode(resolvedScheme === 'dark' ? 'light' : 'dark');
  }, [resolvedScheme, setSchemeMode]);

  const value = useMemo(
    () => ({ schemeMode, resolvedScheme, setSchemeMode, toggleScheme }),
    [schemeMode, resolvedScheme, setSchemeMode, toggleScheme]
  );

  return (
    <NexisThemeContext.Provider value={value}>
      <KitProvider
        scheme={schemeMode}
        accent="#0ea5e9"
        radius={16}
        colors={NEXIS_COLORS}
      >
        {children}
      </KitProvider>
    </NexisThemeContext.Provider>
  );
}

export function useNexisTheme(): NexisThemeContextValue {
  const ctx = useContext(NexisThemeContext);
  if (!ctx) {
    throw new Error('useNexisTheme must be used inside AppTheme');
  }
  return ctx;
}
