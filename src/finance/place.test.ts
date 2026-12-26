import { toCsv } from './export';
import { readImport } from './import';
import { addRecurring, addTransaction, EMPTY_DATA, parseSaved, searchEntries } from './model';

test('địa điểm và người đi cùng: tìm được, đọc lại được, xuất rồi nhập vẫn còn, không theo khoản lặp', () => {
  const input = { kind: 'expense' as const, amount: 1_000, wallet: 'cash', categoryId: 'khac', note: '', date: '2026-12-25', place: 'Đà Lạt', people: 'Nam, Lan' };
  const data = addTransaction(EMPTY_DATA, input);
  expect(searchEntries(data, 'da lat')).toHaveLength(1);
  expect(searchEntries(data, 'lan')).toHaveLength(1);
  expect(parseSaved(JSON.stringify(data)).transactions[0]).toMatchObject({ place: 'Đà Lạt', people: 'Nam, Lan' });
  expect(readImport(EMPTY_DATA, toCsv(data)).transactions[0]).toMatchObject({ place: 'Đà Lạt', people: 'Nam, Lan' });
  const [r] = addRecurring(EMPTY_DATA, input, 'month', '2026-12-25').recurring!;
  expect(r).not.toHaveProperty('place');
  expect(r).not.toHaveProperty('people');
});
