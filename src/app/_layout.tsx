import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, useColorScheme } from 'react-native';

import { startAutoSync, syncNow } from '@/lib/sync';
import { useTheme } from '@/lib/theme';
import { useHydrated } from '@/store';
import { initAuth } from '@/store/auth';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const scheme = useColorScheme();
  const t = useTheme();
  const hydrated = useHydrated();

  useEffect(() => {
    if (!hydrated) return;
    SplashScreen.hideAsync().catch(() => {});
    // Auth must start after local data is loaded so guest data can be adopted.
    const stopAuth = initAuth();
    const stopSync = startAutoSync();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncNow();
    });
    return () => {
      stopAuth();
      stopSync();
      sub.remove();
    };
  }, [hydrated]);

  if (!hydrated) return null;

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: t.accent,
      background: t.bg,
      card: t.bg,
      text: t.text,
      border: t.border,
    },
  };

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal', headerTintColor: t.accent }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="workout"
          options={{ presentation: 'fullScreenModal', headerShown: false, gestureEnabled: false }}
        />
        <Stack.Screen name="gym" options={{ presentation: 'modal', title: 'Gym' }} />
        <Stack.Screen name="template/[id]" options={{ title: 'Template' }} />
        <Stack.Screen
          name="pick-exercise"
          options={{ presentation: 'modal', title: 'Add Exercises' }}
        />
        <Stack.Screen name="history/[id]" options={{ title: 'Workout' }} />
        <Stack.Screen name="exercise/[id]" options={{ title: '' }} />
        <Stack.Screen
          name="exercise-edit"
          options={{ presentation: 'modal', title: 'Custom Exercise' }}
        />
        <Stack.Screen name="auth" options={{ presentation: 'modal', title: 'Account' }} />
        <Stack.Screen name="legal/[doc]" options={{ title: '' }} />
      </Stack>
    </ThemeProvider>
  );
}
