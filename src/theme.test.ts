import { ACCENTS, palette, TONES, type Accent } from './theme';

const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);

test('mọi màu nền đều đọc được chữ, cả sáng và tối', () => {
  const bad: string[] = [];
  for (const tone of Object.keys(TONES)) {
    for (const dark of [false, true]) {
      for (const accent of Object.keys(ACCENTS) as Accent[]) {
        const c = palette(accent, dark, tone);
        for (const key of ['text', 'muted', 'accent', 'danger', 'income'] as const) {
          for (const on of ['background', 'card'] as const) {
            const value = contrast(c[key], c[on]);
            if (value < (key === 'accent' ? 3.9 : 4.5)) bad.push(`${tone} ${dark ? 'tối' : 'sáng'} ${accent} ${key}/${on} ${value.toFixed(2)}`);
          }
        }
      }
    }
  }
  expect(bad).toEqual([]);
});
