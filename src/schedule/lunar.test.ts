import { festivalsOn, lunarOf, lunarText, nextFestivals } from './lunar';
import { addDays } from './model';

const short = (day: string) => {
  const { day: d, month, year, leap } = lunarOf(day);
  return `${d}/${month}${leap ? 'n' : ''}/${year}`;
};

test('mùng 1 Tết đúng lịch Việt Nam, kể cả các năm khác Trung Quốc', () => {
  // 1985, 2007, 2030: Việt Nam ăn Tết trước Trung Quốc.
  for (const day of ['1985-01-21', '2007-02-17', '2023-01-22', '2024-02-10', '2025-01-29', '2026-02-17', '2027-02-06', '2028-01-26', '2030-02-02']) {
    expect(short(day)).toBe(`1/1/${day.slice(0, 4)}`);
  }
});

test('tháng nhuận: 2023 nhuận tháng 2, 2025 nhuận tháng 6; tháng nhuận không lặp lại ngày lễ', () => {
  expect(short('2023-03-22')).toBe('1/2n/2023');
  expect(short('2025-07-25')).toBe('1/6n/2025');
  expect(festivalsOn('2025-08-12')).toEqual([]); // 19/6 nhuận
  expect(festivalsOn('2025-07-13')).toEqual(['Vía Quan Âm thành đạo']);
  expect(festivalsOn('2025-08-08')).toEqual(['Rằm tháng 6 nhuận']);
});

test('ngày lễ, ngày vía', () => {
  expect(lunarText(lunarOf('2026-12-25'))).toBe('17/11 âm lịch, năm Bính Ngọ');
  expect(festivalsOn('2026-12-25')).toEqual(['Lễ Giáng sinh (Noel)', 'Vía Đức Phật A Di Đà']);
  expect(festivalsOn('2026-12-23')).toEqual(['Rằm tháng 11']);
  expect(festivalsOn('2026-04-26')).toEqual(['Giỗ Tổ Hùng Vương']);
  expect(festivalsOn('2026-04-05')).toEqual(['Tết Thanh minh']);
  expect(festivalsOn('2026-05-10')).toEqual(['Ngày của Mẹ']);
  expect(festivalsOn('2026-09-25')).toEqual(['Tết Trung thu', 'Rằm tháng 8']);
  expect(festivalsOn('2027-02-05')).toEqual(['Giao thừa']);
  expect(festivalsOn('2026-12-26')).toEqual([]);
  expect(nextFestivals('2026-12-25', 2)).toEqual([
    { day: '2027-01-01', names: ['Tết Dương lịch'] }, { day: '2027-01-08', names: ['Mùng 1 tháng 12'] },
  ]);
});

test('từ 2000 đến 2060 ngày âm luôn nối tiếp nhau, mỗi năm đúng một giao thừa', () => {
  let before = lunarOf('1999-12-31');
  const eves: Record<string, number> = {};
  for (let day = '2000-01-01'; day < '2060-01-01'; day = addDays(day, 1)) {
    const now = lunarOf(day);
    if (now.day !== 1) expect(Object.values(now).join()).toBe(Object.values({ ...before, day: before.day + 1 }).join());
    else {
      expect([29, 30]).toContain(before.day);
      expect(now.month === before.month ? now.leap : now.month === (before.month % 12) + 1).toBe(true);
      if (now.month === 1 && !now.leap) eves[day.slice(0, 4)] = (eves[day.slice(0, 4)] ?? 0) + 1;
    }
    before = now;
  }
  expect(Object.values(eves)).toEqual(Array(60).fill(1));
}, 30_000);
