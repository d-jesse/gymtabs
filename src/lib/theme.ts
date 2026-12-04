import { useColorScheme } from 'react-native';

export const ACCENT = '#FF5A1F';

const light = {
  bg: '#F4F4F6',
  card: '#FFFFFF',
  elevated: '#EDEDF0',
  text: '#0E0E10',
  subtext: '#6B6F76',
  border: '#E1E2E6',
  accent: ACCENT,
  onAccent: '#FFFFFF',
  success: '#1FA35B',
  danger: '#D93025',
  successBg: '#E3F6EA',
};

const dark: typeof light = {
  bg: '#000000',
  card: '#17181A',
  elevated: '#242528',
  text: '#F5F5F7',
  subtext: '#9A9EA6',
  border: '#2B2C30',
  accent: '#FF6B35',
  onAccent: '#FFFFFF',
  success: '#34C472',
  danger: '#FF5549',
  successBg: '#12301F',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
