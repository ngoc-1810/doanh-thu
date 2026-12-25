import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addCategory, addTransaction, EMPTY_DATA, formatVnd, parseSaved, parseVnd,
  removeTransaction, setOpeningBalances, spentByCategory, totalBalance, walletBalances,
  type FinanceData, type Transaction,
} from './model.ts';

const start = setOpeningBalances(EMPTY_DATA, { cash: 500_000, account: 2_000_000 });
const add = (data: FinanceData, over: Partial<Transaction> = {}) =>
  addTransaction(data, {
    kind: 'expense', amount: 50_000, wallet: 'cash', categoryId: 'sua', note: '',
    date: '2026-01-15', ...over,
  });

test('chưa có giao dịch thì số dư bằng số dư ban đầu', () => {
  assert.deepEqual(walletBalances(start), { cash: 500_000, account: 2_000_000 });
  assert.equal(totalBalance(start), 2_500_000);
});

test('khoản chi chỉ trừ đúng ví, khoản thu chỉ cộng đúng ví', () => {
  const data = add(add(start), { kind: 'income', amount: 1_000_000, wallet: 'account' });
  assert.deepEqual(walletBalances(data), { cash: 450_000, account: 3_000_000 });
  assert.equal(totalBalance(data), 3_450_000);
});

test('chi quá số đang có thì số dư âm', () => {
  assert.equal(walletBalances(add(start, { amount: 600_000 })).cash, -100_000);
});

test('sửa số dư ban đầu vẫn giữ giao dịch, xoá giao dịch thì hoàn lại số dư', () => {
  const data = setOpeningBalances(add(start), { cash: 100_000, account: 0 });
  assert.equal(totalBalance(data), 50_000);
  assert.equal(totalBalance(removeTransaction(data, data.transactions[0].id)), 100_000);
});

test('không làm thay đổi dữ liệu gốc', () => {
  const before = JSON.stringify(start);
  walletBalances(add(start));
  assert.equal(JSON.stringify(start), before);
});

test('cộng khoản chi theo khoản nhỏ, bỏ qua khoản thu', () => {
  const data = add(add(add(start), { categoryId: 'the-thao', amount: 200_000 }), { amount: 30_000 });
  const withIncome = add(data, { kind: 'income' });
  assert.equal(withIncome.transactions[0].categoryId, null);
  assert.deepEqual(spentByCategory(withIncome.transactions), { sua: 80_000, 'the-thao': 200_000 });
});

test('từ chối số tiền, ngày và khoản nhỏ không hợp lệ', () => {
  for (const amount of [0, -1, 1.5, NaN, 1e13]) assert.throws(() => add(start, { amount }));
  for (const date of ['2026-02-30', '15/01/2026', '']) assert.throws(() => add(start, { date }));
  assert.throws(() => add(start, { categoryId: 'khong-co' }));
  assert.throws(() => setOpeningBalances(start, { cash: -1, account: 0 }));
});

test('tự thêm khoản nhỏ, không cho trống hoặc trùng tên', () => {
  const data = addCategory(start, '  Cà phê ');
  assert.equal(data.categories.at(-1)?.name, 'Cà phê');
  assert.throws(() => addCategory(data, 'cà phê'));
  assert.throws(() => addCategory(data, '  '));
});

test('đọc và hiện tiền VND', () => {
  assert.equal(formatVnd(1_500_000), '1.500.000 đ');
  assert.equal(formatVnd(-50_000), '-50.000 đ');
  assert.equal(formatVnd(0), '0 đ');
  assert.equal(parseVnd('1.500.000 đ'), 1_500_000);
  assert.equal(parseVnd(''), 0);
});

test('lưu rồi đọc lại giữ nguyên, dữ liệu hỏng thì báo lỗi', () => {
  const data = add(start);
  assert.deepEqual(parseSaved(JSON.stringify(data)), data);
  assert.deepEqual(parseSaved(null), EMPTY_DATA);
  for (const bad of ['{', 'null', '{"version":2}']) assert.throws(() => parseSaved(bad));
});
