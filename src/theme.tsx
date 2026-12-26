import Storage from 'expo-sqlite/kv-store';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Appearance, Platform, useColorScheme, type ViewStyle } from 'react-native';

const STORAGE_KEY = 'accent';
const MODE_KEY = 'nen';

export const MODES = [{ value: 'auto', label: 'Theo máy' }, { value: 'light', label: 'Sáng' }, { value: 'dark', label: 'Tối' }] as const;
export type Mode = (typeof MODES)[number]['value'];

/** Màu chủ đạo để chọn trong tab Tài khoản. Nền tối cần bản sáng hơn để chữ dễ đọc. `deep` là đầu đậm của dải màu. */
export const ACCENTS = {
  blue: { name: 'Xanh da trời', light: '#0A79B8', deep: '#0B3F7A', dark: '#6CC0F0' },
  orange: { name: 'Cam', light: '#C2410C', deep: '#7A1F2B', dark: '#FFB077' },
  green: { name: 'Xanh lá', light: '#27803D', deep: '#0F4C46', dark: '#7FD19A' },
  pink: { name: 'Hồng', light: '#B0306A', deep: '#5B1F6E', dark: '#F59AC0' },
  purple: { name: 'Tím', light: '#6A4BB0', deep: '#2F2A7A', dark: '#BBA5F2' },
  sky: { name: 'Xanh biển', light: '#1565C0', deep: '#12307A', dark: '#8AB8F5' },
  navy: { name: 'Xanh đậm', light: '#2F4B8F', deep: '#16244F', dark: '#A3B8EE' },
  indigo: { name: 'Chàm', light: '#4A4FC0', deep: '#262A78', dark: '#B0B4F8' },
  violet: { name: 'Tím hoa cà', light: '#8A3FB0', deep: '#47206B', dark: '#D6A8F0' },
  plum: { name: 'Mận', light: '#8E2F6B', deep: '#46153E', dark: '#E9A3CE' },
  rose: { name: 'Hồng đào', light: '#C2355B', deep: '#6E1840', dark: '#F9A0B6' },
  wine: { name: 'Rượu vang', light: '#8C2F39', deep: '#47141F', dark: '#EBA3A8' },
  brick: { name: 'Gạch', light: '#A84B2A', deep: '#5A2118', dark: '#F2AC90' },
  brown: { name: 'Nâu', light: '#7A5535', deep: '#3E2817', dark: '#D9B896' },
  amber: { name: 'Hổ phách', light: '#98600A', deep: '#553008', dark: '#F2C46A' },
  olive: { name: 'Ô liu', light: '#66701C', deep: '#343A0E', dark: '#CBD37C' },
  leaf: { name: 'Lá non', light: '#4A7A1E', deep: '#24430F', dark: '#AFD788' },
  teal: { name: 'Xanh ngọc', light: '#0F7A72', deep: '#0A3F47', dark: '#6FD3C8' },
  cyan: { name: 'Lam', light: '#0B7690', deep: '#093F57', dark: '#72CDE6' },
  slate: { name: 'Xám', light: '#51616E', deep: '#28323B', dark: '#B4C2CE' },
};
export type Accent = keyof typeof ACCENTS;

const light = {
  dark: false, background: '#F0F3F6', card: '#FFFFFF', text: '#1D1D21', muted: '#5F5F68',
  line: '#E8E8EC', field: '#E2E5EA', raised: '#FFFFFF', danger: '#C2352A', income: '#1E7A3C', onAccent: '#FFFFFF',
};
const dark: typeof light = {
  dark: true, background: '#101316', card: '#1C2126', text: '#ECEEF1', muted: '#A6ACB5',
  line: '#2E343B', field: '#2B3138', raised: '#4A5561', danger: '#FFB4AB', income: '#7FD19A', onAccent: '#101316',
};
export type Colors = typeof light & {
  accent: string;
  tint: string;
  shadow: string; // bóng của thẻ
  hero: ViewStyle; // thẻ nổi bật đầu trang, luôn dùng chữ trắng
  fill: ViewStyle; // nút chính, dùng chữ onAccent
};

const palette = (accent: Accent, isDark: boolean): Colors => {
  const { light: from, deep, [isDark ? 'dark' : 'light']: color } = ACCENTS[accent];
  const gradient = `linear-gradient(135deg, ${from}, ${deep})`;
  return {
    ...(isDark ? dark : light),
    accent: color,
    tint: `${color}22`,
    shadow: isDark ? '0 1px 0 rgba(255, 255, 255, 0.06) inset' : '0 1px 2px rgba(16, 32, 56, 0.05), 0 6px 18px rgba(16, 32, 56, 0.07)',
    hero: { backgroundColor: from, backgroundImage: gradient, boxShadow: `0 10px 24px ${from}${isDark ? '33' : '55'}` },
    fill: {
      backgroundColor: color,
      backgroundImage: isDark ? undefined : gradient,
      boxShadow: `0 6px 16px ${color}${isDark ? '33' : '55'}`,
    },
  };
};

const DEFAULT = { accent: 'blue' as Accent, setAccent: (_: Accent) => {}, mode: 'auto' as Mode, setMode: (_: Mode) => {}, colors: palette('blue', false) };
const Context = createContext(DEFAULT);

export function AppTheme({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>('auto');
  const isDark = (useColorScheme() === 'dark' && mode === 'auto') || mode === 'dark';
  const [accent, setAccent] = useState<Accent>('blue');

  useEffect(() => {
    Storage.getItem(STORAGE_KEY)
      .then((saved) => saved && Object.hasOwn(ACCENTS, saved) && setAccent(saved as Accent))
      .catch(console.error);
    Storage.getItem(MODE_KEY)
      .then((saved) => (saved === 'light' || saved === 'dark') && applyMode(saved))
      .catch(console.error);
  }, []);

  // Báo cho cả hệ thống, để thanh tab kính, bàn phím và thanh giờ pin đổi theo. Trình duyệt không có phần này.
  const applyMode = (next: Mode) => {
    if (Platform.OS !== 'web') Appearance.setColorScheme(next);
    setMode(next);
  };
  const chooseMode = (next: Mode) => {
    applyMode(next);
    Storage.setItem(MODE_KEY, next).catch(console.error);
  };

  const choose = (next: Accent) => {
    setAccent(next);
    Storage.setItem(STORAGE_KEY, next).catch(console.error);
  };

  const colors = palette(accent, isDark);
  const base = isDark ? DarkTheme : DefaultTheme;
  return (
    <Context value={{ accent, setAccent: choose, mode, setMode: chooseMode, colors }}>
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
