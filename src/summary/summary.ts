import { formatVnd, rootOf, toDateString, type Category, type Transaction } from '../finance/model';
import { fromDateString, isMonthly, type Period, periodBefore, periodOf, sameDayBefore } from './period';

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

export function totals(transactions: readonly Transaction[], period: { from: string; to: string }) {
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
    if (isMonthly(period)) {
      // Quý và năm chia theo đúng ngày bắt đầu tháng đã chọn, khoảng tự chọn chia theo tháng dương.
      const month = periodOf('month', start, n, { monthStart: period.kind === 'range' ? 1 : start.getDate() });
      // Khoảng tự chọn có thể bắt đầu hoặc kết thúc giữa tháng.
      return { from: month.from < period.from ? period.from : month.from, to: month.to > period.to ? period.to : month.to };
    }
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

/** Thu chi của tháng đang xem và tối đa 5 tháng trước, bỏ các tháng đầu chưa ghi gì. */
export function recentMonths(transactions: readonly Transaction[], month: Period): SpendingBar[] {
  const bars: SpendingBar[] = [];
  for (let p = month; bars.length < 6; p = periodBefore(p)) {
    const { expense, income } = totals(transactions, p);
    bars.unshift({ from: p.from, amount: expense, income });
  }
  const first = bars.findIndex((b) => b.amount > 0 || b.income > 0);
  return first < 0 ? [] : bars.slice(first);
}

/** Mức chi trung bình của tối đa 3 tháng trước, chỉ tính từ tháng bắt đầu ghi. Chưa có tháng nào thì null. */
export function averageBefore(transactions: readonly Transaction[], period: Period): number | null {
  const first = transactions.reduce((min, t) => (t.date < min ? t.date : min), period.from);
  const spent: number[] = [];
  for (let p = periodBefore(period); spent.length < 3 && p.to >= first; p = periodBefore(p)) spent.push(totals(transactions, p).expense);
  return spent.length ? Math.round(spent.reduce((a, b) => a + b) / spent.length) : null;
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
  const previousPeriod = periodBefore(period);
  const { spent, earned, ...current } = totals(transactions, period);
  const { spent: previousSpent, earned: previousEarned, ...previous } = totals(transactions, {
    from: previousPeriod.from,
    to: today && period.kind !== 'range' && isPartial(period, today) ? sameDayBefore(period.kind, fromDateString(today)) : previousPeriod.to,
  });
  return {
    period,
    ...current,
    previous: { period: previousPeriod, ...previous },
    categories: rank(spent, previousSpent),
    sources: rank(earned, previousEarned),
  };
}

/** Gộp mục con vào mục lớn. */
export function rollUp(spends: CategorySpend[], categories: Category[]): CategorySpend[] {
  const now = new Map<string | null, number>();
  const before = new Map<string | null, number>();
  for (const { categoryId, amount, previous } of spends) {
    const root = rootOf(categories, categoryId);
    now.set(root, (now.get(root) ?? 0) + amount);
    before.set(root, (before.get(root) ?? 0) + previous);
  }
  return rank(now, before);
}

export const categoryName = (categories: Category[], id: string | null, income: boolean) =>
  categories.find((x) => x.id === id)?.name ?? (income ? 'Chưa chọn mục' : 'Khoản đã xoá');

/** Bản chữ của tổng kết để gửi qua tin nhắn. */
export function summaryText(title: string, summary: Summary, categories: Category[]): string {
  const list = (heading: string, spends: CategorySpend[], income: boolean) => {
    const total = income ? summary.income : summary.expense;
    const lines = rollUp(spends, categories)
      .filter((x) => x.amount > 0)
      .map((x) => `- ${categoryName(categories, x.categoryId, income)}: ${formatVnd(x.amount)} (${Math.round((x.amount / total) * 100)}%)`);
    return lines.length > 0 ? ['', heading, ...lines] : [];
  };
  return [
    `Tổng kết: ${title}`,
    `Thu: ${formatVnd(summary.income)}`,
    `Chi: ${formatVnd(summary.expense)}`,
    `Chênh lệch: ${formatVnd(summary.net)}`,
    ...list('Chi theo khoản nhỏ', summary.categories, false),
    ...list('Thu theo mục', summary.sources, true),
  ].join('\n');
}
