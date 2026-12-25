import { addDays } from '../schedule/model';
import { debtsByPerson, describeEntry, type FinanceData } from './model';
import { planOf } from './trip';

export type Upcoming = { id: string; title: string; date: string; amount: number; income: boolean; page: 'recurring' | 'debts' | 'events' };

/** Khoản lặp lại sắp tự ghi, chuyến đi sắp khởi hành và nợ tới hẹn trong 7 ngày tới, kể cả nợ đã quá hẹn. Gần nhất đứng trước. */
export function upcoming(data: FinanceData, today: string): Upcoming[] {
  const recurring = (data.recurring ?? []).map((r) => ({
    id: r.id, title: describeEntry(data, { ...r, date: r.next }).title, date: r.next, amount: r.amount,
    income: r.kind === 'income', page: 'recurring' as const,
  }));
  const debts = debtsByPerson(data).flatMap(({ person, owed, due }) =>
    due
      ? [{ id: `debt-${person}`, title: owed > 0 ? `${person} trả nợ` : `Trả nợ ${person}`, date: due, amount: Math.abs(owed), income: owed > 0, page: 'debts' as const }]
      : [],
  );
  const trips = (data.events ?? []).flatMap((e) => {
    const { days, total } = planOf(e);
    return !e.ended && days[0]?.date >= today
      ? [{ id: e.id, title: `Đi ${e.name}`, date: days[0].date, amount: total, income: false, page: 'events' as const }]
      : [];
  });
  const until = addDays(today, 7);
  return [...recurring, ...debts, ...trips].filter((x) => x.date <= until).sort((a, b) => (a.date < b.date ? -1 : 1));
}
