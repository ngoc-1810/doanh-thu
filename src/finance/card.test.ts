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
  const at = (hour: number) => planReminders(data, new Date(2026, 11, 31, hour)).find((r) => r.id === 'summary-card-the')?.at;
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
