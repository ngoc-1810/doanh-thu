import { budgetNotice, monthBudget } from './budget';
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
  expect(total).toEqual({ budget: 300_000, spent: 350_000, daysLeft: 6, perDay: 0 });
});

test('chưa đặt ngân sách thì không có dòng nào, ngân sách sai thì từ chối', () => {
  expect(monthBudget(EMPTY_DATA, new Date(2026, 11, 25)).lines).toEqual([]);
  expect(() => saveCategory(EMPTY_DATA, { id: 'sua', name: 'Sữa', budget: -1 })).toThrow();
});

test('báo ngân sách ngay khi ghi: còn, sắp hết, vượt; tháng khác tính riêng', () => {
  let data = saveCategory(EMPTY_DATA, { id: 'sua', name: 'Sữa', budget: 300_000 });
  data = addTransaction(data, spend('sua', 200_000, '2026-12-01'));
  const notice = (amount: number, date = '2026-12-25') => budgetNotice(data, 'sua', amount, date);
  expect(notice(10_000)).toEqual({ over: false, text: 'Ngân sách Sữa tháng 12 còn 90.000 đ.' });
  expect(notice(40_000)?.text).toBe('Sắp hết. Ngân sách Sữa tháng 12 còn 60.000 đ.');
  expect(notice(150_000)).toEqual({ over: true, text: 'Vượt ngân sách Sữa tháng 12: 50.000 đ.' });
  expect(notice(150_000, '2026-11-30')?.over).toBe(false);
  expect(budgetNotice(data, 'khac', 10_000, '2026-12-25')).toBeNull();
});

test('mức nên chi mỗi ngày tính cả hôm nay; vượt ngân sách thì bằng 0', () => {
  const withBudget = (budget: number) => ({
    ...EMPTY_DATA, categories: EMPTY_DATA.categories.map((c) => (c.id === 'an-uong' ? { ...c, budget } : c)),
  });
  expect(monthBudget(withBudget(700_000), new Date(2026, 11, 25)).perDay).toBe(100_000);
  const over = addTransaction(withBudget(1000), {
    kind: 'expense', amount: 5000, wallet: 'cash', categoryId: 'an-uong', note: '', date: '2026-12-25',
  });
  expect(monthBudget(over, new Date(2026, 11, 25)).perDay).toBe(0);
});
