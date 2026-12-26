import { booksOf } from '../finance/books';
import { cardDues, debtsByPerson, describeEntry, shownVnd, toDateString, walletBalances, walletsOf, type FinanceData, type NotifyKind } from '../finance/model';
import { tripDates } from '../finance/trip';
import { fromDateString, periodOf } from './period';
import { summarize } from './summary';

/** Giờ gửi khi người dùng chưa đổi: tổng kết vào tối cuối kỳ, ngày hẹn vào buổi sáng. */
const DEFAULT_TIME = { week: '20:00', month: '20:00', due: '09:00' };

/** Giờ gửi của một loại thông báo, null là đang tắt. */
export function notifyTime(data: Pick<FinanceData, 'notify'>, kind: NotifyKind): string | null {
  const time = data.notify?.[kind] ?? DEFAULT_TIME[kind];
  return time === 'off' ? null : time;
}

const atTime = (date: string, time: string) => {
  const [hour, minute] = time.split(':').map(Number);
  const at = fromDateString(date, hour);
  at.setMinutes(minute);
  return at;
};

// iOS chỉ giữ 64 thông báo đặt trước cho cả app, phần còn lại dành cho lịch hằng ngày.
const AHEAD = { week: 4, month: 3, due: 15 };

export const REMINDER_ID_PREFIX = 'summary-';
/** Thông báo của những thứ có ngày hẹn. */
export const DUE_ID_PREFIX = `${REMINDER_ID_PREFIX}due-`;

export type SummaryReminder = {
  id: string;
  at: Date;
  title: string;
  body: string;
  url: string; // màn hình mở ra khi chạm
};

/**
 * Các thông báo cần đặt trước, tính từ `now`: tổng kết của sổ đang mở, và mọi thứ có ngày hẹn của mọi sổ.
 * Nội dung bị chốt lúc đặt, nên phải đặt lại mỗi khi giao dịch thay đổi thì con số mới đúng.
 */
export function planReminders(data: FinanceData, now: Date): SummaryReminder[] {
  const reminders: SummaryReminder[] = [];
  for (const kind of ['week', 'month'] as const) {
    const time = notifyTime(data, kind);
    if (!time) continue;
    for (let offset = 0; offset < AHEAD[kind]; offset++) {
      const period = periodOf(kind, now, offset, data);
      const at = atTime(period.to, time);
      if (at <= now) continue;
      const { income, expense, net } = summarize(data.transactions, period);
      reminders.push({
        id: `${REMINDER_ID_PREFIX}${kind}-${period.from}`,
        at,
        title: kind === 'week' ? 'Tổng kết thu chi tuần này' : 'Tổng kết thu chi tháng này',
        body:
          income || expense
            ? `Thu ${shownVnd(data, income)}, chi ${shownVnd(data, expense)}, chênh lệch ${shownVnd(data, net)}.`
            : 'Chưa ghi khoản thu chi nào.',
        url: `/tong-ket?kind=${kind}&date=${period.from}`,
      });
    }
  }
  const dueTime = notifyTime(data, 'due');
  if (!dueTime) return reminders;
  // Đã qua giờ báo của hôm nay thì tính từ mai.
  const passed = atTime(toDateString(now), dueTime) <= now;
  const from = toDateString(new Date(now.getFullYear(), now.getMonth(), now.getDate() + (passed ? 1 : 0)));
  const due = booksOf(data)
    .flatMap((book) => datesOf(book.data, from).map((x) => ({ ...x, book })))
    .filter((x) => x.date >= from)
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .slice(0, AHEAD.due);
  for (const { key, title, text, label, amount, date, page, book } of due) {
    const body = [
      text,
      amount && `${label} ${shownVnd(data, amount)}.`,
      data.books?.length && `Ghi trong sổ ${book.name}.`,
    ].filter(Boolean).join(' ');
    reminders.push({
      id: `${DUE_ID_PREFIX}${key.replace('-', book.id === 'main' ? '-' : `-${book.id}-`)}`,
      at: atTime(date, dueTime),
      title,
      body: body || 'Chạm để xem.',
      url: `/tai-khoan?mo=${page}${data.books?.length ? `&so=${book.id}` : ''}`,
    });
  }
  return reminders;
}

type Due = { key: string; title: string; text?: string; label: string; amount: number; date: string; page: string };

/** Mọi thứ có ngày hẹn trong một sổ. */
function datesOf(data: FinanceData, from: string): Due[] {
  const debts = debtsByPerson(data).flatMap(({ person, owed, due }) =>
    due ? [{ key: `debt-${person.toLowerCase()}`, title: owed > 0 ? `Hôm nay ${person} hẹn trả bạn` : `Hôm nay bạn hẹn trả ${person}`, label: 'Còn', amount: Math.abs(owed), date: due, page: 'debts' }] : []);
  const cards = cardDues(data, from).map(({ id, name, owed, date }) => ({
    key: `card-${id}`, title: `Hôm nay trả nợ thẻ ${name}`, label: 'Còn', amount: owed, date, page: 'wallets',
  }));
  const recurring = (data.recurring ?? []).map((r) => {
    const name = r.note || describeEntry(data, { ...r, date: r.next }).title;
    return r.bill
      ? { key: `bill-${r.id}`, title: `Hôm nay tới hạn ${name}`, label: 'Lần trước', amount: r.amount, date: r.next, page: 'recurring' }
      : { key: `auto-${r.id}`, title: `Hôm nay tới ngày ${name}`, label: r.kind === 'income' ? 'App tự ghi thu' : 'App tự ghi chi', amount: r.amount, date: r.next, page: 'recurring' };
  });
  const balances = walletBalances(data);
  const wallets = walletsOf(data).flatMap(({ id, name, goal = 0, goalDate, limit, closeDay }) => [
    ...(goalDate && balances[id] < goal
      ? [{ key: `goal-${id}`, title: `Hôm nay tới hạn mục tiêu ${name}`, label: 'Còn thiếu', amount: goal - balances[id], date: goalDate, page: 'wallets' }]
      : []),
    ...(limit && closeDay && balances[id] < 0
      ? [{ key: `close-${id}`, title: `Hôm nay chốt sao kê thẻ ${name}`, label: 'Đang nợ', amount: -balances[id], date: nextOn(closeDay, from), page: 'wallets' }]
      : []),
  ]);
  const trips = (data.events ?? []).flatMap((e) => {
    if (e.ended || e.quiet) return [];
    return tripDates(e).map((x) => ({ key: `trip-${e.id}-${x.date}`, title: x.title, text: x.text, label: '', amount: 0, date: x.date, page: 'events' }));
  });
  return [...debts, ...cards, ...recurring, ...wallets, ...trips];
}

/** Lần tới của ngày `day` hằng tháng, tính từ `from`. Tháng ngắn thì lấy ngày cuối tháng. */
function nextOn(day: number, from: string): string {
  const [year, month] = from.split('-').map(Number);
  const inMonth = (m: number) => toDateString(new Date(year, m, Math.min(day, new Date(year, m + 1, 0).getDate())));
  return inMonth(month - 1) >= from ? inMonth(month - 1) : inMonth(month);
}
