import Storage from 'expo-sqlite/kv-store';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

const STORAGE_KEY = 'accent';

/** Màu chủ đạo để chọn trong tab Tài khoản. Nền tối cần bản sáng hơn để chữ dễ đọc. */
export const ACCENTS = {
  blue: { name: 'Xanh da trời', light: '#0A79B8', dark: '#6CC0F0' },
  orange: { name: 'Cam', light: '#C2410C', dark: '#FFB077' },
  green: { name: 'Xanh lá', light: '#27803D', dark: '#7FD19A' },
  pink: { name: 'Hồng', light: '#B0306A', dark: '#F59AC0' },
  purple: { name: 'Tím', light: '#6A4BB0', dark: '#BBA5F2' },
};
export type Accent = keyof typeof ACCENTS;

const light = {
  dark: false, background: '#F0F3F6', card: '#FFFFFF', text: '#1D1D21', muted: '#5F5F68',
  line: '#E8E8EC', field: '#E2E5EA', danger: '#C2352A', income: '#1E7A3C', onAccent: '#FFFFFF',
};
const dark: typeof light = {
  dark: true, background: '#101316', card: '#1C2126', text: '#ECEEF1', muted: '#A6ACB5',
  line: '#2E343B', field: '#2B3138', danger: '#FFB4AB', income: '#7FD19A', onAccent: '#101316',
};
export type Colors = typeof light & { accent: string; tint: string };

const palette = (accent: Accent, isDark: boolean): Colors => {
  const color = ACCENTS[accent][isDark ? 'dark' : 'light'];
  return { ...(isDark ? dark : light), accent: color, tint: `${color}22` };
};

const DEFAULT = { accent: 'blue' as Accent, setAccent: (_: Accent) => {}, colors: palette('blue', false) };
const Context = createContext(DEFAULT);

export function AppTheme({ children }: { children: ReactNode }) {
  const isDark = useColorScheme() === 'dark';
  const [accent, setAccent] = useState<Accent>('blue');

  useEffect(() => {
    Storage.getItem(STORAGE_KEY)
      .then((saved) => saved && Object.hasOwn(ACCENTS, saved) && setAccent(saved as Accent))
      .catch(console.error);
  }, []);

  const choose = (next: Accent) => {
    setAccent(next);
    Storage.setItem(STORAGE_KEY, next).catch(console.error);
  };

  const colors = palette(accent, isDark);
  const base = isDark ? DarkTheme : DefaultTheme;
  return (
    <Context value={{ accent, setAccent: choose, colors }}>
      <ThemeProvider
        value={{
          ...base,
          colors: {
            ...base.colors, primary: colors.accent, background: colors.background,
            card: colors.card, text: colors.text, border: colors.line,
          },
        }}
      >
        {children}
      </ThemeProvider>
    </Context>
  );
}

export const useAccent = () => useContext(Context);
export const useColors = () => useContext(Context).colors;
