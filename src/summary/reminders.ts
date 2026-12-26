import { booksOf } from '../finance/books';
import { cardDues, debtsByPerson, describeEntry, shownVnd, toDateString, type FinanceData } from '../finance/model';
import { fromDateString, periodOf } from './period';
import { summarize } from './summary';

// TỰ ĐOÁN: gửi lúc 20 giờ ngày cuối kỳ (Chủ nhật, và ngày cuối tháng).
export const REMINDER_HOUR = 20;

// iOS chỉ giữ 64 thông báo đặt trước cho cả app, phần còn lại dành cho lịch hằng ngày.
const AHEAD = { week: 4, month: 3, debt: 10 };
const DEBT_HOUR = 9;

export const REMINDER_ID_PREFIX = 'summary-';

export type SummaryReminder = {
  id: string;
  at: Date;
  title: string;
  body: string;
  url: string; // màn hình mở ra khi chạm
};

/**
 * Các thông báo cần đặt trước, tính từ `now`: tổng kết của sổ đang mở, hẹn trả nợ, ngày trả thẻ và hoá đơn của mọi sổ.
 * Nội dung bị chốt lúc đặt, nên phải đặt lại mỗi khi giao dịch thay đổi thì con số mới đúng.
 */
export function planReminders(data: FinanceData, now: Date): SummaryReminder[] {
  const reminders: SummaryReminder[] = [];
  for (const kind of ['week', 'month'] as const) {
    for (let offset = 0; offset < AHEAD[kind]; offset++) {
      const period = periodOf(kind, now, offset, data);
      const at = fromDateString(period.to, REMINDER_HOUR);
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
  // Đã qua giờ báo của hôm nay thì tính ngày trả thẻ từ mai.
  const from = toDateString(new Date(now.getFullYear(), now.getMonth(), now.getDate() + (now.getHours() < DEBT_HOUR ? 0 : 1)));
  const due = booksOf(data)
    .flatMap((book) => {
      const prefix = book.id === 'main' ? '' : `${book.id}-`;
      return [
        ...debtsByPerson(book.data).flatMap(({ person, owed, due }) =>
          due ? [{ key: `debt-${prefix}${person.toLowerCase()}`, title: owed > 0 ? `Hôm nay ${person} hẹn trả bạn` : `Hôm nay bạn hẹn trả ${person}`, owed, date: due, page: 'debts', book }] : []),
        ...cardDues(book.data, from).map(({ id, name, owed, date }) => ({
          key: `card-${prefix}${id}`, title: `Hôm nay trả nợ thẻ ${name}`, owed, date, page: 'wallets', book,
        })),
        ...(book.data.recurring ?? []).filter((r) => r.bill).map((r) => ({
          key: `bill-${prefix}${r.id}`, title: `Hôm nay tới hạn ${r.note || describeEntry(book.data, { ...r, date: r.next }).title}`, owed: r.amount, date: r.next, page: 'recurring', book,
        })),
      ];
    })
    .map((x) => ({ ...x, at: fromDateString(x.date, DEBT_HOUR) }))
    .filter((x) => x.at > now)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, AHEAD.debt);
  for (const { key, title, owed, at, page, book } of due) {
    reminders.push({
      id: `${REMINDER_ID_PREFIX}${key}`,
      at,
      title,
      body: `${page === 'recurring' ? 'Lần trước' : 'Còn'} ${shownVnd(data, Math.abs(owed))}.${data.books?.length ? ` Ghi trong sổ ${book.name}.` : ''}`,
      url: `/tai-khoan?mo=${page}${data.books?.length ? `&so=${book.id}` : ''}`,
    });
  }
  return reminders;
}
