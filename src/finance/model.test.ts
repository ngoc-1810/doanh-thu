import {
  addCategory, addTransaction, EMPTY_DATA, formatVnd, parseSaved, parseVnd,
  removeTransaction, setOpeningBalances, spentByCategory, totalBalance, walletBalances,
  type FinanceData, type Transaction,
} from './model';

const start = setOpeningBalances(EMPTY_DATA, { cash: 500_000, account: 2_000_000 });
const add = (data: FinanceData, over: Partial<Transaction> = {}) =>
  addTransaction(data, {
    kind: 'expense', amount: 50_000, wallet: 'cash', categoryId: 'sua', note: '',
    date: '2026-01-15', ...over,
  });

test('chưa có giao dịch thì số dư bằng số dư ban đầu', () => {
  expect(walletBalances(start)).toEqual({ cash: 500_000, account: 2_000_000 });
  expect(totalBalance(start)).toBe(2_500_000);
});

test('khoản chi chỉ trừ đúng ví, khoản thu chỉ cộng đúng ví', () => {
  const data = add(add(start), { kind: 'income', amount: 1_000_000, wallet: 'account' });
  expect(walletBalances(data)).toEqual({ cash: 450_000, account: 3_000_000 });
  expect(totalBalance(data)).toBe(3_450_000);
});

test('chi quá số đang có thì số dư âm', () => {
  expect(walletBalances(add(start, { amount: 600_000 })).cash).toBe(-100_000);
});

test('sửa số dư ban đầu vẫn giữ giao dịch, xoá giao dịch thì hoàn lại số dư', () => {
  const data = setOpeningBalances(add(start), { cash: 100_000, account: 0 });
  expect(totalBalance(data)).toBe(50_000);
  expect(totalBalance(removeTransaction(data, data.transactions[0].id))).toBe(100_000);
});

test('không làm thay đổi dữ liệu gốc', () => {
  const before = JSON.stringify(start);
  walletBalances(add(start));
  expect(JSON.stringify(start)).toBe(before);
});

test('cộng khoản chi theo khoản nhỏ, bỏ qua khoản thu', () => {
  const data = add(add(add(start), { categoryId: 'the-thao', amount: 200_000 }), { amount: 30_000 });
  const withIncome = add(data, { kind: 'income' });
  expect(withIncome.transactions[0].categoryId).toBe(null);
  expect(spentByCategory(withIncome.transactions)).toEqual({ sua: 80_000, 'the-thao': 200_000 });
});

test('từ chối số tiền, ngày và khoản nhỏ không hợp lệ', () => {
  for (const amount of [0, -1, 1.5, NaN, 1e13]) expect(() => add(start, { amount })).toThrow();
  for (const date of ['2026-02-30', '15/01/2026', '']) expect(() => add(start, { date })).toThrow();
  expect(() => add(start, { categoryId: 'khong-co' })).toThrow();
  expect(() => setOpeningBalances(start, { cash: -1, account: 0 })).toThrow();
});

test('tự thêm khoản nhỏ, không cho trống hoặc trùng tên', () => {
  const data = addCategory(start, '  Cà phê ');
  expect(data.categories.at(-1)?.name).toBe('Cà phê');
  expect(() => addCategory(data, 'cà phê')).toThrow();
  expect(() => addCategory(data, '  ')).toThrow();
});

test('đọc và hiện tiền VND', () => {
  expect(formatVnd(1_500_000)).toBe('1.500.000 đ');
  expect(formatVnd(-50_000)).toBe('-50.000 đ');
  expect(formatVnd(0)).toBe('0 đ');
  expect(parseVnd('1.500.000 đ')).toBe(1_500_000);
  expect(parseVnd('')).toBe(0);
});

test('lưu rồi đọc lại giữ nguyên, dữ liệu hỏng thì báo lỗi', () => {
  const data = add(start);
  expect(parseSaved(JSON.stringify(data))).toEqual(data);
  expect(parseSaved(null)).toEqual(EMPTY_DATA);
  for (const bad of ['{', 'null', '{"version":2}']) expect(() => parseSaved(bad)).toThrow();
});
