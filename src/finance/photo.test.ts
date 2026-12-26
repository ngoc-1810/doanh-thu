import Storage from 'expo-sqlite/kv-store';

import { addBook } from './books';
import { addRecurring, addTransaction, deleteEntries, EMPTY_DATA, parseSaved } from './model';
import { cleanPhotos, photoIds, toText } from './photo';
import { readReceipt } from './receipt';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getAllKeys: jest.fn(), removeItem: jest.fn(async () => {}) },
}));

const input = { kind: 'expense' as const, amount: 9_000, wallet: 'cash', categoryId: 'khac', note: '', date: '2026-12-25', photo: 'a' };

test('ghép nhãn và số tiền nằm ở hai cột rồi đọc được tổng tiền', () => {
  const line = (text: string, x: number, y: number) => ({ text, x, y, height: 14 });
  const text = toText([line('200.000', 90, 43), line('Tổng cộng', 0, 20), line('131.000', 90, 23), line('Tiền khách đưa', 0, 40), line('MART', 0, 0)]);
  expect(text).toBe('MART\nTổng cộng 131.000\nTiền khách đưa 200.000');
  expect(readReceipt(text, '2026-12-25').amount).toBe(131_000);
  expect(toText([])).toBe('');
});

test('ảnh còn dùng khi khoản nằm trong Khoản đã xoá hoặc ở sổ khác; ảnh thừa thì dọn', async () => {
  let data = addTransaction(EMPTY_DATA, input, 'x');
  expect(parseSaved(JSON.stringify(data))).toEqual(data);
  expect(() => parseSaved(JSON.stringify({ ...data, transactions: [{ ...data.transactions[0], photo: 5 }] }))).toThrow();
  expect(() => parseSaved(JSON.stringify({ ...data, transactions: [{ ...data.transactions[0], photoMore: 'b' }] }))).toThrow();
  data = deleteEntries(data, new Set(['x']));
  expect([...photoIds(data)]).toEqual(['a']);
  const other = addBook(data, 'Quán', '2026-12-25');
  expect([...photoIds(addTransaction(other, { ...input, photo: 'b', photoMore: ['c'] }))].sort()).toEqual(['a', 'b', 'c']);

  jest.mocked(Storage.getAllKeys).mockResolvedValue(['finance', 'anh-a', 'anh-cu', 'account']);
  await cleanPhotos(data);
  expect(jest.mocked(Storage.removeItem).mock.calls).toEqual([['anh-cu']]);
});

test('khoản lặp lại không mang theo ảnh hoá đơn của lần đầu', () => {
  const data = addRecurring(EMPTY_DATA, input, 'month', '2026-12-25');
  expect(data.transactions[0].photo).toBe('a');
  expect(data.recurring![0]).not.toHaveProperty('photo');
});
