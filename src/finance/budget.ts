import { daysIn, fromDateString, periodOf } from '../summary/period';
import { summarize, totals, type CategorySpend } from '../summary/summary';
import { familyOf, formatVnd, rootOf, toDateString, type Category, type FinanceData } from './model';

export type BudgetLine = { category: Category; budget: number; spent: number };

/** Từng khoản nhỏ có đặt ngân sách tháng (`budget`) hoặc tuần (`weekBudget`). Ngân sách mục lớn tính cả mục con. */
const linesOf = (data: FinanceData, spends: CategorySpend[], key: 'budget' | 'weekBudget'): BudgetLine[] =>
  data.categories
    .filter((category) => category[key] && !category.deleted)
    .map((category) => {
      const family = familyOf(data.categories, category.id);
      const spent = spends.reduce((sum, s) => (s.categoryId && family.has(s.categoryId) ? sum + s.amount : sum), 0);
      return { category, budget: category[key]!, spent };
    });

/** Ngân sách tuần của từng khoản nhỏ, trong tuần chứa `today`. */
export const weekLines = (data: FinanceData, today: Date) =>
  linesOf(data, summarize(data.transactions, periodOf('week', today, 0, data)).categories, 'weekBudget');

/** Ngân sách của tháng chứa `today`. Có đặt ngân sách cả tháng thì tính mọi khoản chi; không thì chỉ cộng các khoản nhỏ có đặt. */
export function monthBudget(data: FinanceData, today: Date) {
  const period = periodOf('month', today, 0, data);
  const { categories: spends, expense } = summarize(data.transactions, period);
  const lines = linesOf(data, spends, 'budget');
  // Mục lớn đã có ngân sách thì không cộng mục con lần nữa.
  const top = lines.filter(({ category: { id } }) => {
    const root = rootOf(data.categories, id);
    return root === id || !lines.some((l) => l.category.id === root);
  });
  const sum = (key: 'budget' | 'spent') => top.reduce((total, line) => total + line[key], 0);
  const daysLeft = daysIn({ from: toDateString(today), to: period.to }) - 1;
  const budget = data.budget || sum('budget');
  const spent = data.budget ? expense : sum('spent');
  const passed = daysIn({ from: period.from, to: toDateString(today) });
  return {
    lines, budget, spent, daysLeft,
    // Mức nên chi mỗi ngày, tính cả hôm nay.
    perDay: Math.max(0, Math.floor((budget - spent) / (daysLeft + 1))),
    // Cả tháng sẽ chi bao nhiêu nếu giữ mức chi như từ đầu tháng. Tuần đầu ít ngày quá nên chưa đoán.
    forecast: passed >= 7 && daysLeft > 0 ? Math.round((spent / passed) * (passed + daysLeft) / 1000) * 1000 : null,
  };
}

/** Ngân sách của tuần chứa `today`, tính mọi khoản chi. Chưa đặt thì null. */
export function weekBudget(data: FinanceData, today: Date) {
  if (!data.weekBudget) return null;
  const period = periodOf('week', today, 0, data);
  return {
    budget: data.weekBudget,
    spent: totals(data.transactions, period).expense,
    daysLeft: daysIn({ from: toDateString(today), to: period.to }) - 1,
  };
}

/** Câu báo ngân sách khi sắp ghi thêm `amount`: vượt, sắp hết (từ 80%), hoặc còn lại. Xét khoản nhỏ, cả tháng và cả tuần. Chưa đặt ngân sách thì null. */
export function budgetNotice(data: FinanceData, categoryId: string | null, amount: number, date: string) {
  const { lines, budget, spent } = monthBudget(data, fromDateString(date));
  const root = rootOf(data.categories, categoryId);
  const pick = (from: BudgetLine[]) => {
    const own = [categoryId, root].flatMap((id) => from.find((l) => l.category.id === id) ?? []);
    return own.find((l) => l.spent + amount > l.budget) ?? own[0];
  };
  const line = pick(lines);
  const weekly = pick(weekLines(data, fromDateString(date)));
  const month = `tháng ${Number(periodOf('month', fromDateString(date), 0, data).from.slice(5, 7))}`;
  const notice = (name: string, budget: number, spent: number) => {
    const left = budget - spent - amount;
    if (left < 0) return { over: true, text: `Vượt ngân sách ${name}: ${formatVnd(-left)}.` };
    const text = `Ngân sách ${name} còn ${formatVnd(left)}.`;
    return { over: false, text: left <= budget * 0.2 ? `Sắp hết. ${text}` : text };
  };
  const one = line ? notice(`${line.category.name} ${month}`, line.budget, line.spent) : null;
  const all = data.budget ? notice(month, budget, spent) : null;
  const week = weekBudget(data, fromDateString(date));
  const oneWeek = weekly ? notice(`${weekly.category.name} tuần`, weekly.budget, weekly.spent) : null;
  const found = [one, oneWeek, all, week && notice('tuần', week.budget, week.spent)].filter((x) => x !== null);
  // Chỉ báo một câu: vượt thì ưu tiên, còn lại thì báo khoản nhỏ trước.
  return found.find((x) => x.over) ?? found[0] ?? null;
}
