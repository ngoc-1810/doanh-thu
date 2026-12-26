import { isDateString, periodOf } from './period';

const range = (kind: 'week' | 'month' | 'quarter', date: Date, offset = 0) => {
  const p = periodOf(kind, date, offset);
  return [p.from, p.to];
};

describe('ranh giới tuần (thứ Hai đến Chủ nhật)', () => {
  test.each([
    ['0 giờ thứ Hai', new Date(2026, 11, 21, 0, 0, 0)],
    ['giữa tuần', new Date(2026, 11, 25, 12)],
    ['23:59:59 Chủ nhật', new Date(2026, 11, 27, 23, 59, 59)],
  ])('%s thuộc tuần 21/12 đến 27/12', (_name, date) => {
    expect(range('week', date)).toEqual(['2026-12-21', '2026-12-27']);
  });
  test('0 giờ thứ Hai kế tiếp đã sang tuần mới', () => {
    expect(range('week', new Date(2026, 11, 28))).toEqual(['2026-12-28', '2027-01-03']);
  });
  test('tuần vắt qua năm mới, và tuần trước của nó', () => {
    expect(range('week', new Date(2027, 0, 1))).toEqual(['2026-12-28', '2027-01-03']);
    expect(range('week', new Date(2027, 0, 1), -1)).toEqual(['2026-12-21', '2026-12-27']);
  });
});

describe('ranh giới tháng', () => {
  test('tháng 2 năm thường và năm nhuận', () => {
    expect(range('month', new Date(2027, 1, 10))).toEqual(['2027-02-01', '2027-02-28']);
    expect(range('month', new Date(2028, 1, 10))).toEqual(['2028-02-01', '2028-02-29']);
  });
  test('giây cuối của tháng và giây đầu của tháng sau', () => {
    expect(range('month', new Date(2026, 11, 31, 23, 59, 59))).toEqual(['2026-12-01', '2026-12-31']);
    expect(range('month', new Date(2027, 0, 1))).toEqual(['2027-01-01', '2027-01-31']);
  });
  test('từ ngày 31/3 lùi một tháng ra tháng 2, không nhảy cóc', () => {
    expect(range('month', new Date(2027, 2, 31), -1)).toEqual(['2027-02-01', '2027-02-28']);
  });
  test('tháng 1 lùi về tháng 12 năm trước', () => {
    expect(range('month', new Date(2027, 0, 15), -1)).toEqual(['2026-12-01', '2026-12-31']);
  });
});

test('quý: đủ ba tháng, quý 1 lùi về quý 4 năm trước', () => {
  expect(range('quarter', new Date(2026, 11, 31))).toEqual(['2026-10-01', '2026-12-31']);
  expect(range('quarter', new Date(2027, 2, 31), -1)).toEqual(['2026-10-01', '2026-12-31']);
  expect(range('quarter', new Date(2027, 1, 1), 1)).toEqual(['2027-04-01', '2027-06-30']);
});

test('ngày sai trên đường dẫn bị từ chối', () => {
  expect(isDateString('2028-02-29')).toBe(true);
  for (const bad of ['2027-02-29', '2026-13-01', '9999-12-31', '1000-01-01', 'abc', '', undefined]) {
    expect(isDateString(bad)).toBe(false);
  }
});
