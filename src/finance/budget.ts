import { fromDateString, periodOf } from '../summary/period';
import { summarize } from '../summary/summary';
import type { Category, FinanceData } from './model';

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
  return {
    lines,
    budget: sum('budget'),
    spent: sum('spent'),
    daysLeft: fromDateString(period.to).getDate() - today.getDate(),
  };
}
