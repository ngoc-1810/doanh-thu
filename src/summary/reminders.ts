import { formatVnd, type Transaction } from '../finance/model';
import { fromDateString, type Period, type PeriodKind, periodOf } from './period';
import { summarize } from './summary';

// TỰ ĐOÁN: gửi lúc 20 giờ ngày cuối kỳ (Chủ nhật, và ngày cuối tháng).
export const REMINDER_HOUR = 20;

// iOS chỉ giữ 64 thông báo đặt trước cho cả app, phần còn lại dành cho lịch hằng ngày.
const AHEAD: Record<PeriodKind, number> = { week: 4, month: 3 };

export const REMINDER_ID_PREFIX = 'summary-';

export type SummaryReminder = {
  id: string;
  at: Date;
  title: string;
  body: string;
  period: Period;
};

/**
 * Các thông báo tổng kết cần đặt trước, tính từ `now`.
 * Nội dung bị chốt lúc đặt, nên phải đặt lại mỗi khi giao dịch thay đổi thì con số mới đúng.
 */
export function planReminders(transactions: readonly Transaction[], now: Date): SummaryReminder[] {
  const reminders: SummaryReminder[] = [];
  for (const kind of ['week', 'month'] as const) {
    for (let offset = 0; offset < AHEAD[kind]; offset++) {
      const period = periodOf(kind, now, offset);
      const at = fromDateString(period.to, REMINDER_HOUR);
      if (at <= now) continue;
      const { income, expense, net } = summarize(transactions, period);
      reminders.push({
        id: `${REMINDER_ID_PREFIX}${kind}-${period.from}`,
        at,
        title: kind === 'week' ? 'Tổng kết thu chi tuần này' : 'Tổng kết thu chi tháng này',
        body:
          income || expense
            ? `Thu ${formatVnd(income)}, chi ${formatVnd(expense)}, chênh lệch ${formatVnd(net)}.`
            : 'Chưa ghi khoản thu chi nào.',
        period,
      });
    }
  }
  return reminders;
}
