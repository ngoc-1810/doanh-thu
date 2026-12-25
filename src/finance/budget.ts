import { fromDateString, periodOf } from '../summary/period';
import { summarize } from '../summary/summary';
import { formatVnd, type Category, type FinanceData } from './model';

export type BudgetLine = { category: Category; budget: number; spent: number };

/** Ngân sách của tháng chứa `today`. Chỉ tính chi của các khoản nhỏ có đặt ngân sách. */
export function monthBudget(data: FinanceData, today: Date) {
  const period = periodOf('month', today);
  const spends = summarize(data.transactions, period).categories;
  const lines: BudgetLine[] = data.categories
    .filter((category) => category.budget && !category.deleted)
    .map((category) => ({
      category,
      budget: category.budget!,
      spent: spends.find((s) => s.categoryId === category.id)?.amount ?? 0,
    }));
  const sum = (key: 'budget' | 'spent') => lines.reduce((total, line) => total + line[key], 0);
  const daysLeft = fromDateString(period.to).getDate() - today.getDate();
  const budget = sum('budget');
  const spent = sum('spent');
  // Mức nên chi mỗi ngày, tính cả hôm nay.
  return { lines, budget, spent, daysLeft, perDay: Math.max(0, Math.floor((budget - spent) / (daysLeft + 1))) };
}

/** Câu báo ngân sách khi sắp ghi thêm `amount`: vượt, sắp hết (từ 80%), hoặc còn lại. Chưa đặt ngân sách thì null. */
export function budgetNotice(data: FinanceData, categoryId: string | null, amount: number, date: string) {
  const line = monthBudget(data, fromDateString(date)).lines.find((l) => l.category.id === categoryId);
  if (!line) return null;
  const { category, budget } = line;
  const left = budget - line.spent - amount;
  const month = `tháng ${Number(date.slice(5, 7))}`;
  if (left < 0) return { over: true, text: `Vượt ngân sách ${category.name} ${month}: ${formatVnd(-left)}.` };
  const text = `Ngân sách ${category.name} ${month} còn ${formatVnd(left)}.`;
  return { over: false, text: left <= budget * 0.2 ? `Sắp hết. ${text}` : text };
}
