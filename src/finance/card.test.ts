import { planReminders } from '../summary/reminders';
import { addTransaction, addTransfer, adjustBalance, cardDues, EMPTY_DATA, parseSaved, setWallets, totalBalance, walletBalances } from './model';
import { upcoming } from './upcoming';

const card = { id: 'the', name: 'Visa', limit: 10_000_000, payDay: 31 };
const data = addTransaction(
  setWallets(EMPTY_DATA, [...EMPTY_DATA.banks, card], { cash: 5_000_000, account: 0, the: -1_000_000 }),
  { kind: 'expense', amount: 500_000, wallet: 'the', categoryId: 'khac', note: '', date: '2026-12-20' },
);

test('thẻ tín dụng: nợ ban đầu và khoản chi cộng thành nợ, lưu rồi đọc lại được, trả xong thì hết nhắc', () => {
  expect(parseSaved(JSON.stringify(data))).toEqual(data);
  expect(totalBalance(data)).toBe(3_500_000);
  expect(cardDues(data, '2026-12-25')).toEqual([{ id: 'the', name: 'Visa', owed: 1_500_000, date: '2026-12-31' }]);
  const paid = addTransfer(data, { from: 'cash', to: 'the', amount: 1_500_000, note: '', date: '2026-12-25' });
  expect(cardDues(paid, '2026-12-25')).toEqual([]);
  expect(walletBalances(adjustBalance(data, 'the', -900_000, '2026-12-25')).the).toBe(-900_000);
});

test('ngày trả: tháng ngắn lấy ngày cuối, qua ngày thì sang tháng sau', () => {
  const withDay = (payDay: number) => ({ ...data, banks: [{ ...card, payDay }] });
  expect(cardDues(data, '2027-02-10')[0].date).toBe('2027-02-28');
  expect(cardDues(withDay(15), '2026-12-15')[0].date).toBe('2026-12-15');
  expect(cardDues(withDay(15), '2026-12-16')[0].date).toBe('2027-01-15');
});

test('hiện ở Sắp tới và nhắc lúc 9 giờ; qua 9 giờ ngày trả thì nhắc tháng sau', () => {
  expect(upcoming(data, '2026-12-25')).toMatchObject([{ title: 'Trả nợ thẻ Visa', date: '2026-12-31', amount: 1_500_000, page: 'wallets' }]);
  const at = (hour: number) => planReminders(data, new Date(2026, 11, 31, hour)).find((r) => r.id === 'summary-due-card-the')?.at;
  expect(at(8)).toEqual(new Date(2026, 11, 31, 9));
  expect(at(9)).toEqual(new Date(2027, 0, 31, 9));
});

test('thẻ thiếu hạn mức hoặc ngày trả sai thì từ chối; ví thường không được âm', () => {
  const save = (change: object, opening = 0) =>
    setWallets(EMPTY_DATA, [...EMPTY_DATA.banks, { id: 'the', name: 'Visa', ...change }], { cash: 0, account: 0, the: opening });
  expect(() => save({ limit: 0 })).toThrow('hạn mức');
  expect(() => save({}, -5)).toThrow('Số dư ban đầu');
  expect(() => parseSaved(JSON.stringify({ ...data, banks: [{ ...card, payDay: 40 }] }))).toThrow();
});

test('ngày chốt sao kê: chỉ đòi nợ tới ngày chốt, trừ tiền đã trả; trả đủ thì tính kỳ sau', () => {
  const bank = { ...card, payDay: 15, closeDay: 25 };
  const spend = (d: typeof data, amount: number, date: string) =>
    addTransaction(d, { kind: 'expense', amount, wallet: 'the', categoryId: 'khac', note: '', date });
  let book = setWallets(EMPTY_DATA, [...EMPTY_DATA.banks, bank], { cash: 9_000_000, account: 0, the: 0 });
  book = spend(spend(book, 700_000, '2026-12-20'), 300_000, '2026-12-28');
  const pay = (amount: number) => addTransfer(book, { from: 'cash', to: 'the', amount, note: '', date: '2027-01-03' });
  const due = (d: typeof data, today = '2027-01-05') => cardDues(d, today).map((x) => [x.owed, x.date]);
  expect(due(book)).toEqual([[700_000, '2027-01-15']]);
  expect(due(pay(200_000))).toEqual([[500_000, '2027-01-15']]);
  expect(due(pay(700_000))).toEqual([[300_000, '2027-02-15']]);
  expect(due(pay(1_000_000))).toEqual([]);
  expect(due(book, '2026-12-24')).toEqual([[1_000_000, '2027-01-15']]); // chưa chốt thì tính cả nợ
  expect(() => parseSaved(JSON.stringify({ ...book, banks: [{ ...bank, closeDay: 0 }] }))).toThrow();
});
