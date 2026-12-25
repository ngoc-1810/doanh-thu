import { monthBudget } from './budget';
import { addTransaction, EMPTY_DATA, saveCategory } from './model';

const spend = (categoryId: string, amount: number, date: string) => ({
  kind: 'expense' as const, amount, wallet: 'cash', categoryId, note: '', date,
});

test('ngân sách chỉ tính chi trong tháng của khoản có đặt', () => {
  let data = saveCategory(EMPTY_DATA, { id: 'sua', name: 'Sữa', budget: 300_000 });
  data = addTransaction(data, spend('sua', 350_000, '2026-12-01'));
  data = addTransaction(data, spend('sua', 90_000, '2026-11-30'));
  data = addTransaction(data, spend('khac', 70_000, '2026-12-02'));

  const { lines, ...total } = monthBudget(data, new Date(2026, 11, 25));
  expect(lines.map((l) => [l.category.id, l.budget, l.spent])).toEqual([['sua', 300_000, 350_000]]);
  expect(total).toEqual({ budget: 300_000, spent: 350_000, daysLeft: 6 });
});

test('chưa đặt ngân sách thì không có dòng nào, ngân sách sai thì từ chối', () => {
  expect(monthBudget(EMPTY_DATA, new Date(2026, 11, 25)).lines).toEqual([]);
  expect(() => saveCategory(EMPTY_DATA, { id: 'sua', name: 'Sữa', budget: -1 })).toThrow();
});
