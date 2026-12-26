import { budgetNotice, monthBudget, weekBudget, weekLines } from './budget';
import { addTransaction, EMPTY_DATA, parseSaved, saveCategory, setMonthBudget, setWeekBudget } from './model';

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
  expect(total).toEqual({ budget: 300_000, spent: 350_000, daysLeft: 6, perDay: 0, forecast: 434_000 });
  const forecast = (day: number) => monthBudget(data, new Date(2026, 11, day)).forecast;
  expect([forecast(6), forecast(7), forecast(31)]).toEqual([null, 1_550_000, null]); // tuần đầu và ngày cuối thì không đoán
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

test('ngân sách cả tháng tính mọi khoản chi, vượt cả tháng thì báo trước khoản nhỏ còn dư', () => {
  let data = setMonthBudget(saveCategory(EMPTY_DATA, { id: 'sua', name: 'Sữa', budget: 300_000 }), 1_000_000);
  data = addTransaction(data, spend('khac', 900_000, '2026-12-02'));
  expect(parseSaved(JSON.stringify(data))).toEqual(data);
  expect(monthBudget(data, new Date(2026, 11, 25))).toMatchObject({ budget: 1_000_000, spent: 900_000 });
  const notice = (id: string, amount: number) => budgetNotice(data, id, amount, '2026-12-25')?.text;
  expect(notice('sua', 50_000)).toBe('Ngân sách Sữa tháng 12 còn 250.000 đ.');
  expect(notice('sua', 150_000)).toBe('Vượt ngân sách tháng 12: 50.000 đ.');
  expect(notice('sua', 350_000)).toBe('Vượt ngân sách Sữa tháng 12: 50.000 đ.');
  expect(notice('khac', 10_000)).toBe('Sắp hết. Ngân sách tháng 12 còn 90.000 đ.');
  expect(monthBudget(setMonthBudget(data, 0), new Date(2026, 11, 25)).budget).toBe(300_000);
});

test('tháng bắt đầu ngày 5 thì ngân sách tính theo tháng đó', () => {
  let data = { ...setMonthBudget(EMPTY_DATA, 310_000), monthStart: 5 };
  data = addTransaction(data, spend('khac', 50_000, '2026-12-04')) as typeof data;
  data = addTransaction(data, spend('khac', 10_000, '2027-01-02')) as typeof data;
  expect(monthBudget(data, new Date(2026, 11, 26))).toMatchObject({ spent: 10_000, daysLeft: 9, perDay: 30_000 });
  expect(budgetNotice(data, 'khac', 0, '2027-01-02')?.text).toBe('Ngân sách tháng 12 còn 300.000 đ.');
  expect(parseSaved(JSON.stringify(data)).monthStart).toBe(5);
  expect(() => parseSaved(JSON.stringify({ ...data, monthStart: 31 }))).toThrow();
});

test('ngân sách tuần: tính từ đầu tuần, vượt tuần thì báo trước khi tháng còn', () => {
  expect(weekBudget(EMPTY_DATA, new Date(2026, 11, 25))).toBeNull();
  let data = setWeekBudget(setMonthBudget(EMPTY_DATA, 1_000_000), 100_000);
  data = addTransaction(data, spend('sua', 60_000, '2026-12-21')); // thứ hai
  data = addTransaction(data, spend('sua', 50_000, '2026-12-20')); // tuần trước
  expect(weekBudget(data, new Date(2026, 11, 25))).toEqual({ budget: 100_000, spent: 60_000, daysLeft: 2 });
  expect(budgetNotice(data, 'sua', 10_000, '2026-12-25')?.text).toContain('tháng 12 còn');
  expect(budgetNotice(data, 'sua', 50_000, '2026-12-25')).toEqual({ over: true, text: 'Vượt ngân sách tuần: 10.000 đ.' });
  expect(parseSaved(JSON.stringify(data))).toEqual(data);
  expect(() => setWeekBudget(data, -1)).toThrow();
});

test('ngân sách tuần của từng khoản nhỏ: tính cả mục con, vượt thì báo trước', () => {
  const an = EMPTY_DATA.categories.find((c) => c.id === 'an-uong')!;
  const sua = EMPTY_DATA.categories.find((c) => c.id === 'sua')!;
  let data = saveCategory(saveCategory(EMPTY_DATA, { ...an, budget: 1_000_000, weekBudget: 100_000 }), { ...sua, parent: 'an-uong' });
  data = addTransaction(data, spend('sua', 60_000, '2026-12-21'));
  data = addTransaction(data, spend('an-uong', 50_000, '2026-12-20')); // tuần trước
  expect(weekLines(data, new Date(2026, 11, 25))).toMatchObject([{ budget: 100_000, spent: 60_000 }]);
  expect(budgetNotice(data, 'sua', 10_000, '2026-12-25')?.text).toBe('Ngân sách Ăn uống tháng 12 còn 880.000 đ.');
  expect(budgetNotice(data, 'sua', 50_000, '2026-12-25')).toEqual({ over: true, text: 'Vượt ngân sách Ăn uống tuần: 10.000 đ.' });
  expect(parseSaved(JSON.stringify(data))).toEqual(data);
  expect(() => saveCategory(data, { ...an, weekBudget: -1 })).toThrow();
});
