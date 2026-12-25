import { slicesOf } from './Donut';

const items = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `K${i}`, amount: 10 * (n - i), color: '#A65A00' }));

test('biểu đồ vòng: không trùng màu, gộp phần nhỏ, giữ nguyên tổng', () => {
  for (const n of [1, 2, 5, 6, 7, 13]) {
    const slices = slicesOf(items(n));
    expect(new Set(slices.map((x) => x.color)).size).toBe(slices.length);
    expect(slices.length).toBeLessThanOrEqual(6);
    expect(slices.reduce((sum, x) => sum + x.amount, 0)).toBe(items(n).reduce((sum, x) => sum + x.amount, 0));
  }
  expect(slicesOf(items(7)).at(-1)).toMatchObject({ name: 'Còn lại', amount: 30 });
});
