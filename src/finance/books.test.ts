import { describe as summary, isEmpty } from '../account/plan';
import { relinkTasks } from './backup';
import { addBook, booksOf, countAll, current, moveToBook, openBook, removeBook, renameBook } from './books';
import { addRecurring, addTransaction, parseSaved, totalBalance, type FinanceData } from './model';

const today = '2026-12-26';
const spend = (data: FinanceData, amount: number) =>
  addTransaction(data, { kind: 'expense', amount, wallet: 'cash', categoryId: 'khac', note: '', date: today });
const id = (data: FinanceData, name: string) => booksOf(data).find((b) => b.name === name)!.id;

test('dữ liệu cũ là Sổ chính; sổ mới trống, tiền hai sổ không lẫn, mở qua lại vẫn đủ', () => {
  const main = { ...spend(parseSaved(null), 1_000), monthStart: 5, budget: 9_000 };
  let data = addBook(main, ' Cửa hàng ', today);
  expect([current(data).name, totalBalance(data), data.monthStart, data.budget]).toEqual(['Cửa hàng', 0, 5, undefined]);
  data = parseSaved(JSON.stringify(spend(data, 50)));
  data = openBook(data, 'main', today);
  expect([current(data).name, totalBalance(data), data.budget, countAll(data)]).toEqual(['Sổ chính', -1_000, 9_000, 2]);
  expect(data.transactions).toEqual(main.transactions);
  data = openBook(data, id(data, 'Cửa hàng'), today);
  expect(totalBalance(data)).toBe(-50);
  expect(data.books).toHaveLength(1);
  expect(data.books![0].data.books).toBeUndefined();
});

test('tên sổ không trống, không trùng; xoá chỉ bỏ sổ đang cất', () => {
  let data = addBook(parseSaved(null), 'Cửa hàng', today);
  expect(() => addBook(data, ' ', today)).toThrow('Hãy nhập tên sổ.');
  expect(() => renameBook(data, 'main', 'cửa hàng')).toThrow('đã có rồi');
  data = renameBook(renameBook(data, 'main', 'Gia đình'), current(data).id, 'Quán');
  expect(booksOf(data).map((b) => b.name)).toEqual(['Gia đình', 'Quán']);
  expect(booksOf(removeBook(data, current(data).id))).toHaveLength(2);
  expect(booksOf(removeBook(data, 'main')).map((b) => b.name)).toEqual(['Quán']);
});

test('khoản lặp lại tới hạn khi sổ đang cất được ghi lúc mở lại', () => {
  const input = { kind: 'expense', amount: 100, wallet: 'cash', categoryId: 'khac', note: '', date: today } as const;
  const main = addRecurring(parseSaved(null), input, 'week', today);
  const data = openBook(addBook(main, 'Quán', today), 'main', '2027-01-02');
  expect(data.transactions).toHaveLength(2);
});

test('lưu tài khoản: sổ đang mở trống nhưng sổ khác có khoản thì không coi là trống; việc trong lịch của mọi sổ được nối lại; sổ hỏng thì báo', () => {
  const plan = [{ id: 'a', type: 'eat' as const, name: 'Lẩu', place: '', date: today, time: '19:00', cost: 0, taskId: 8 }];
  const data = addBook({ ...spend(parseSaved(null), 1_000), events: [{ id: 'dl', name: 'Đà Lạt', plan }] }, 'Quán', today);
  expect(isEmpty({ finance: data, tasks: [] })).toBe(false);
  expect(summary({ finance: data, tasks: [] })).toBe('2 sổ, 1 khoản, tổng -1.000 đ, 0 việc trong lịch');
  expect(relinkTasks(data, new Map([[8, 3]])).books![0].data.events![0].plan![0].taskId).toBe(3);
  expect(() => parseSaved(JSON.stringify({ ...data, books: [{ id: 'x', name: 'X', data: { version: 9 } }] }))).toThrow();
});

test('chuyển tiền sang sổ khác: tổng không đổi, không tính vào thu chi; sai ví hoặc số tiền thì không sổ nào đổi', () => {
  const data = addBook(spend(parseSaved(null), 1_000), 'Quán', today);
  const input = { amount: 300, from: 'cash', to: 'cash', date: today };
  const moved = moveToBook(data, 'main', input);
  expect(booksOf(moved).map((b) => [b.name, totalBalance(b.data)])).toEqual([['Quán', -300], ['Sổ chính', -700]]);
  expect(booksOf(moved).every((b) => b.data.transactions[0].unreported)).toBe(true);
  expect(parseSaved(JSON.stringify(moved))).toEqual(moved);
  expect(() => moveToBook(data, 'main', { ...input, amount: 0 })).toThrow('Số tiền');
  expect(() => moveToBook(data, 'main', { ...input, to: 'x' })).toThrow('Hãy chọn ví.');
  expect(() => moveToBook(data, 'mất', input)).toThrow('Hãy chọn sổ nhận tiền.');
});
