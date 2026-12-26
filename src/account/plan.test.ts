import { EMPTY_DATA } from '../finance/model';
import { hash, isEmpty, split, nextBackup } from './plan';

test('dữ liệu mặc định là trống, có số dư hoặc có việc thì không', () => {
  expect(isEmpty({ finance: EMPTY_DATA, tasks: [] })).toBe(true);
  expect(isEmpty({ finance: { ...EMPTY_DATA, openingBalances: { cash: 1 } }, tasks: [] })).toBe(false);
  expect(isEmpty({ finance: EMPTY_DATA, tasks: [{ id: 1, title: 'a', day: '2026-12-26', time: '08:00', repeat: 'none', doneDays: [] }] })).toBe(false);
});

test('cắt phần ghép lại đủ, không cắt đôi biểu tượng cảm xúc; số băm đổi khi chữ đổi', () => {
  const text = 'a🍜bữa trưa🍜🍜';
  for (const size of [2, 3, 5, 100]) {
    const parts = split(text, size);
    expect(parts.join('')).toBe(text);
    expect(parts.every((p) => p.isWellFormed())).toBe(true);
  }
  expect(hash('ab')).not.toBe(hash('ba'));
  expect(Number.isSafeInteger(hash('ab'))).toBe(true);
});

test('chỉ có món cần mua cũng không phải máy trống', () => {
  expect(isEmpty({ finance: { ...EMPTY_DATA, shopping: [{ id: '1', name: 'sữa' }] } } as Parameters<typeof isEmpty>[0])).toBe(false);
});

test('sao lưu cách vài ngày tính từ lần gần nhất; chọn ngay hoặc chưa lưu lần nào thì không phải chờ', () => {
  expect(nextBackup(3, '2026-12-26T01:00:00.000Z')).toBe('2026-12-29T01:00:00.000Z');
  expect(nextBackup(undefined, '2026-12-26T01:00:00.000Z')).toBeNull();
  expect(nextBackup(7, null)).toBeNull();
});
