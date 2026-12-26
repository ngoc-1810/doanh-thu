import { toDateString, type Transaction } from '../finance/model';
import { fromDateString, isMonthly, type Period, periodOf, sameDayBefore } from './period';

type Totals = { income: number; expense: number; net: number };

export type CategorySpend = { categoryId: string | null; amount: number; previous: number };

export type Summary = Totals & {
  period: Period;
  previous: Totals & { period: Period };
  /** Chi nhiều nhất đứng trước. Có cả khoản nhỏ chỉ phát sinh ở kỳ trước. */
  categories: CategorySpend[];
  /** Như trên, với khoản thu. categoryId null là khoản thu không chọn mục. */
  sources: CategorySpend[];
};

function totals(transactions: readonly Transaction[], period: { from: string; to: string }) {
  let income = 0;
  let expense = 0;
  const spent = new Map<string | null, number>();
  const earned = new Map<string | null, number>();
  for (const t of transactions) {
    // Chuỗi YYYY-MM-DD so sánh theo chữ cũng chính là so sánh theo ngày.
    if (t.unreported || t.date < period.from || t.date > period.to) continue;
    if (t.kind === 'income') {
      income += t.amount;
      earned.set(t.categoryId, (earned.get(t.categoryId) ?? 0) + t.amount);
    } else {
      expense += t.amount;
      spent.set(t.categoryId, (spent.get(t.categoryId) ?? 0) + t.amount);
    }
  }
  return { income, expense, net: income - expense, spent, earned };
}

/** Kỳ đang diễn ra và chưa tới ngày cuối. */
export const isPartial = (period: Period, today: string) => period.from <= today && today < period.to;

export type SpendingBar = { from: string; amount: number; income: number };

/** Tiền chi và thu của từng cột trong biểu đồ: theo ngày với tuần và tháng, theo tháng với quý và năm. */
export function spendingBars(transactions: readonly Transaction[], period: Period): SpendingBar[] {
  const bars: SpendingBar[] = [];
  const step = (n: number) => {
    const start = fromDateString(period.from);
    if (isMonthly(period.kind)) return periodOf('month', start, n);
    start.setDate(start.getDate() + n);
    const day = toDateString(start);
    return { from: day, to: day };
  };
  for (let n = 0, bar = step(0); bar.from <= period.to; bar = step(++n)) {
    const { expense, income } = totals(transactions, bar);
    bars.push({ from: bar.from, amount: expense, income });
  }
  return bars;
}

function rank(now: Map<string | null, number>, before: Map<string | null, number>): CategorySpend[] {
  return [...new Set([...now.keys(), ...before.keys()])]
    .map((categoryId) => ({
      categoryId,
      amount: now.get(categoryId) ?? 0,
      previous: before.get(categoryId) ?? 0,
    }))
    .sort((a, b) => b.amount - a.amount || b.previous - a.previous);
}

/** Có `today` nằm giữa kỳ thì chỉ so với kỳ trước tính đến cùng lúc đó, vì so với cả kỳ trước thì lúc nào cũng ra giảm. */
export function summarize(transactions: readonly Transaction[], period: Period, today?: string): Summary {
  const previousPeriod = periodOf(period.kind, fromDateString(period.from), -1);
  const { spent, earned, ...current } = totals(transactions, period);
  const { spent: previousSpent, earned: previousEarned, ...previous } = totals(transactions, {
    from: previousPeriod.from,
    to: today && isPartial(period, today) ? sameDayBefore(period.kind, fromDateString(today)) : previousPeriod.to,
  });
  return {
    period,
    ...current,
    previous: { period: previousPeriod, ...previous },
    categories: rank(spent, previousSpent),
    sources: rank(earned, previousEarned),
  };
}
