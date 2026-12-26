import Storage from 'expo-sqlite/kv-store';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Appearance, Platform, useColorScheme, type ViewStyle } from 'react-native';

const STORAGE_KEY = 'accent';
const MODE_KEY = 'nen';
const TONE_KEY = 'mau-nen';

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

/** Màu nền để chọn. Nền sáng, nền tối, thẻ và đường kẻ đều pha từ `mix`; không có thì giữ màu gốc. */
export const TONES: Record<string, { name: string; mix?: string }> = {
  plain: { name: 'Gốc' },
  sky: { name: 'Trời', mix: '#2F8FE0' },
  sea: { name: 'Biển', mix: '#0FA3B8' },
  mint: { name: 'Bạc hà', mix: '#1FB57A' },
  leaf: { name: 'Lá non', mix: '#7DB52A' },
  cream: { name: 'Kem', mix: '#E0A92A' },
  peach: { name: 'Đào', mix: '#F0803C' },
  rose: { name: 'Hồng phấn', mix: '#EE5C8E' },
  lilac: { name: 'Tím mơ', mix: '#B45CE0' },
  lavender: { name: 'Oải hương', mix: '#7564F0' },
  cocoa: { name: 'Ca cao', mix: '#9A6238' },
  sakura: { name: 'Anh đào', mix: '#E0405A' },
};

const mixHex = (base: string, other: string, part: number) =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(base.slice(i, i + 2), 16) * (1 - part) + parseInt(other.slice(i, i + 2), 16) * part).toString(16).padStart(2, '0')).join('')}`;

/** Màu bạn: nửa giữa màu gốc và màu lệch một phần ba vòng màu. */
const spin = (hex: string) => mixHex(hex, `#${hex.slice(5, 7)}${hex.slice(1, 3)}${hex.slice(3, 5)}`, 0.6);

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
  page: string; // các quầng sáng màu trên nền trang
  shadow: string; // bóng của thẻ
  panel: ViewStyle; // thẻ: nền, viền sáng và bóng nhiều lớp
  hero: ViewStyle; // thẻ nổi bật đầu trang, luôn dùng chữ trắng
  fill: ViewStyle; // nút chính, dùng chữ onAccent
};

/** Bảng màu nền sau khi pha. Nền pha đậm hơn thẻ để thẻ vẫn nổi lên. */
const toned = (tone: string, isDark: boolean): typeof light => {
  const base = isDark ? dark : light;
  const { mix } = TONES[tone];
  if (!mix) return base;
  const blend = (key: 'background' | 'card' | 'line' | 'field' | 'raised', part: number) => ({ [key]: mixHex(base[key], mix, part) });
  return isDark
    ? { ...base, ...blend('background', 0.12), ...blend('card', 0.14), ...blend('line', 0.16), ...blend('field', 0.16), ...blend('raised', 0.12) }
    : { ...base, background: mixHex('#FFFFFF', mix, 0.12), ...blend('line', 0.1), ...blend('field', 0.14) };
};

export const palette = (accent: Accent, isDark: boolean, tone = 'plain'): Colors => {
  const { light: from, deep, [isDark ? 'dark' : 'light']: color } = ACCENTS[accent];
  const gradient = `linear-gradient(135deg, ${from}, ${deep})`;
  const base = toned(tone, isDark);
  // Bóng sát mép cho rõ khối, bóng rộng pha màu chính cho thẻ nổi lên.
  const shadow = isDark
    ? '0 1px 0 rgba(255, 255, 255, 0.09) inset, 0 2px 4px rgba(0, 0, 0, 0.3), 0 14px 32px rgba(0, 0, 0, 0.38)'
    : `0 1px 2px rgba(16, 32, 56, 0.06), 0 4px 10px rgba(16, 32, 56, 0.05), 0 18px 40px ${deep}24`;
  return {
    ...base,
    accent: color,
    tint: `${color}22`,
    page: [
      `radial-gradient(circle at 0% 0%, ${color}${isDark ? '3D' : '2B'} 0%, ${color}00 55%)`,
      `radial-gradient(circle at 100% 8%, ${spin(color)}${isDark ? '2E' : '26'} 0%, ${spin(color)}00 45%)`,
    ].join(', '),
    shadow,
    panel: { backgroundColor: base.card, borderWidth: 1, borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255, 255, 255, 0.9)', boxShadow: shadow },
    hero: { backgroundColor: from, backgroundImage: gradient, boxShadow: `0 1px 0 rgba(255, 255, 255, 0.28) inset, 0 4px 10px ${from}33, 0 16px 32px ${from}${isDark ? '33' : '4D'}` },
    fill: {
      backgroundColor: color,
      backgroundImage: isDark ? undefined : gradient,
      boxShadow: `0 1px 0 rgba(255, 255, 255, 0.24) inset, 0 6px 16px ${color}${isDark ? '33' : '55'}`,
    },
  };
};

const DEFAULT = { accent: 'blue' as Accent, setAccent: (_: Accent) => {}, mode: 'auto' as Mode, setMode: (_: Mode) => {}, tone: 'plain', setTone: (_: string) => {}, colors: palette('blue', false) };
const Context = createContext(DEFAULT);

export function AppTheme({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>('auto');
  const isDark = (useColorScheme() === 'dark' && mode === 'auto') || mode === 'dark';
  const [accent, setAccent] = useState<Accent>('blue');
  const [tone, setTone] = useState('plain');

  useEffect(() => {
    Storage.getItem(STORAGE_KEY)
      .then((saved) => saved && Object.hasOwn(ACCENTS, saved) && setAccent(saved as Accent))
      .catch(console.error);
    Storage.getItem(TONE_KEY)
      .then((saved) => saved && Object.hasOwn(TONES, saved) && setTone(saved))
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

  const chooseTone = (next: string) => {
    setTone(next);
    Storage.setItem(TONE_KEY, next).catch(console.error);
  };

  const colors = palette(accent, isDark, tone);
  const base = isDark ? DarkTheme : DefaultTheme;
  return (
    <Context value={{ accent, setAccent: choose, mode, setMode: chooseMode, tone, setTone: chooseTone, colors }}>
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
