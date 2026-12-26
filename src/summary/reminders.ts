import { booksOf } from '../finance/books';
import { debtsByPerson, formatVnd, type FinanceData } from '../finance/model';
import { fromDateString, periodOf } from './period';
import { summarize } from './summary';

// TỰ ĐOÁN: gửi lúc 20 giờ ngày cuối kỳ (Chủ nhật, và ngày cuối tháng).
export const REMINDER_HOUR = 20;

// iOS chỉ giữ 64 thông báo đặt trước cho cả app, phần còn lại dành cho lịch hằng ngày.
const AHEAD = { week: 4, month: 3, debt: 3 };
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
 * Các thông báo cần đặt trước, tính từ `now`: tổng kết của sổ đang mở, hẹn trả nợ của mọi sổ.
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
            ? `Thu ${formatVnd(income)}, chi ${formatVnd(expense)}, chênh lệch ${formatVnd(net)}.`
            : 'Chưa ghi khoản thu chi nào.',
        url: `/tong-ket?kind=${kind}&date=${period.from}`,
      });
    }
  }
  const due = booksOf(data)
    .flatMap((book) => debtsByPerson(book.data).map((p) => ({ ...p, book })))
    .flatMap((p) => (p.due ? [{ ...p, at: fromDateString(p.due, DEBT_HOUR) }] : []))
    .filter((p) => p.at > now)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, AHEAD.debt);
  for (const { person, owed, at, book } of due) {
    reminders.push({
      id: `${REMINDER_ID_PREFIX}debt-${book.id === 'main' ? '' : `${book.id}-`}${person.toLowerCase()}`,
      at,
      title: owed > 0 ? `Hôm nay ${person} hẹn trả bạn` : `Hôm nay bạn hẹn trả ${person}`,
      body: `Còn ${formatVnd(Math.abs(owed))}.${data.books?.length ? ` Ghi trong sổ ${book.name}.` : ''}`,
      url: `/tai-khoan?mo=debts${data.books?.length ? `&so=${book.id}` : ''}`,
    });
  }
  return reminders;
}
