import { periodOf } from '../summary/period';
import { rollUp, summarize } from '../summary/summary';
import { budgetNotice, monthBudget } from './budget';
import {
  addTransaction, EMPTY_DATA, familyOf, inTree, mergeCategory, parseSaved, removeCategory, rootOf, saveCategory, searchEntries, type FinanceData,
} from './model';

const NOW = new Date(2026, 11, 25);
const spend = (data: FinanceData, categoryId: string, amount: number) =>
  addTransaction(data, { kind: 'expense', amount, wallet: 'cash', categoryId, note: '', date: '2026-12-10' });
const child = (data: FinanceData, id: string, parent?: string, budget = 0) => saveCategory(data, { id, name: id, parent, budget });
let data = saveCategory(EMPTY_DATA, { id: 'an-uong', name: 'Ăn uống', budget: 100_000 });
data = child(child(data, 'cafe', 'an-uong', 30_000), 'cho', 'an-uong');
data = spend(spend(spend(data, 'an-uong', 10_000), 'cafe', 25_000), 'cho', 50_000);
const roots = (d: FinanceData) => rollUp(summarize(d.transactions, periodOf('month', NOW)).categories, d.categories).map((x) => [x.categoryId, x.amount]);

test('tổng kết, bộ lọc và thứ tự gộp theo mục lớn; lưu rồi mở lại vẫn vậy', () => {
  expect(parseSaved(JSON.stringify(data))).toEqual(data);
  expect(roots(data)).toEqual([['an-uong', 85_000]]);
  expect(searchEntries(data, '', { categoryId: 'an-uong' })).toHaveLength(3);
  expect(searchEntries(data, '', { categoryId: 'cafe' })).toHaveLength(1);
  const ids = inTree(data.categories).map((c) => c.id);
  const at = ids.indexOf('an-uong');
  expect(ids.slice(at, at + 3)).toEqual(['an-uong', 'cafe', 'cho']);
  expect(ids).toHaveLength(data.categories.length);
  expect(inTree(EMPTY_DATA.categories)).toEqual(EMPTY_DATA.categories);
});

test('ngân sách mục lớn tính cả mục con và không cộng hai lần; báo mục nào vượt trước', () => {
  const { lines, budget, spent } = monthBudget(data, NOW);
  expect(lines.map((l) => [l.category.id, l.spent])).toEqual(expect.arrayContaining([['an-uong', 85_000], ['cafe', 25_000]]));
  expect([budget, spent]).toEqual([100_000, 85_000]);
  expect(budgetNotice(data, 'cho', 20_000, '2026-12-25')).toEqual({ over: true, text: 'Vượt ngân sách Ăn uống tháng 12: 5.000 đ.' });
  expect(budgetNotice(data, 'cafe', 6_000, '2026-12-25')?.text).toContain('Vượt ngân sách cafe');
});

test('chỉ một cấp, cùng loại thu chi; dữ liệu vòng tròn không treo', () => {
  expect(() => child(data, 'moi', 'cafe')).toThrow();
  expect(() => child(data, 'moi', 'luong')).toThrow();
  expect(() => child(data, 'cafe', 'cafe')).toThrow();
  expect(() => child(data, 'an-uong', 'khac')).toThrow('khoản con');
  const loop = [{ id: 'a', name: 'a', parent: 'b' }, { id: 'b', name: 'b', parent: 'a' }];
  expect(inTree(loop)).toEqual(loop);
});

test('xoá hoặc gộp mục lớn thì mục con vẫn còn', () => {
  const removed = removeCategory(data, 'an-uong');
  expect(rootOf(removed.categories, 'cafe')).toBe('cafe');
  const moved = mergeCategory(data, 'an-uong', 'khac');
  expect([...familyOf(moved.categories, 'khac')].sort()).toEqual(['cafe', 'cho', 'khac']);
  expect(roots(moved)).toEqual([['khac', 85_000]]);
  const up = mergeCategory(data, 'an-uong', 'cafe');
  expect(rootOf(up.categories, 'cafe')).toBe('cafe');
  expect(rootOf(up.categories, 'cho')).toBe('cafe');
  expect(roots(removeCategory(data, 'cafe'))).toEqual([['an-uong', 85_000]]);
});
