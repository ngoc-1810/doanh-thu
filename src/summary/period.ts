import { toDateString } from '../finance/model';

export type PeriodKind = 'week' | 'month' | 'quarter' | 'year';

/** Một kỳ tổng kết. `from` và `to` là ngày địa phương YYYY-MM-DD, cả hai đều nằm trong kỳ. */
export type Period = { kind: PeriodKind | 'range'; from: string; to: string }; // range: khoảng ngày tự chọn

const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;
/** Số ngày từ `from` đến `to`, tính cả hai đầu. */
export const daysIn = ({ from, to }: { from: string; to: string }) => dayNumber(to) - dayNumber(from) + 1;

/** Kỳ dài thì biểu đồ chia theo tháng, kỳ ngắn chia theo ngày. */
export const isMonthly = (period: Period) =>
  period.kind === 'quarter' || period.kind === 'year' || (period.kind === 'range' && daysIn(period) > 31);

/** Người dùng chọn trong Cài đặt: ngày bắt đầu tháng (1 đến 28), tháng đầu năm (1 đến 12), thứ bắt đầu tuần (0 = Chủ nhật, 1 = thứ Hai). */
export type Starts = { monthStart?: number; weekStart?: number; yearStart?: number };

/** Đổi YYYY-MM-DD thành Date theo giờ của máy. */
export function fromDateString(date: string, hour = 0): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day, hour);
}

/** Kỳ chứa `date`, dịch đi `offset` kỳ (-1 là kỳ trước, 1 là kỳ sau). Tháng 12 bắt đầu ngày 5 là 05/12 đến 04/01. */
export function periodOf(kind: PeriodKind, date: Date, offset = 0, { monthStart = 1, weekStart = 1, yearStart = 1 }: Starts = {}): Period {
  if (kind === 'week') {
    const first = date.getDate() - ((date.getDay() - weekStart + 7) % 7) + offset * 7;
    const day = (n: number) => toDateString(new Date(date.getFullYear(), date.getMonth(), first + n));
    return { kind, from: day(0), to: day(6) };
  }
  const length = { month: 1, quarter: 3, year: 12 }[kind];
  // Chưa tới ngày bắt đầu thì vẫn thuộc tháng trước.
  const start = new Date(date.getFullYear(), date.getMonth() - (date.getDate() < monthStart ? 1 : 0), 1);
  const month = start.getMonth() - ((start.getMonth() - (kind === 'year' ? yearStart - 1 : 0) + 12) % length) + offset * length;
  const day = (m: number, d: number) => toDateString(new Date(start.getFullYear(), m, d));
  // Ngày 0 chính là ngày cuối của tháng trước đó.
  return { kind, from: day(month, monthStart), to: day(month + length, monthStart - 1) };
}

/** Kỳ liền trước. Với khoảng tự chọn là số ngày bằng vậy, ngay trước đó. */
export function periodBefore(period: Period): Period {
  const first = fromDateString(period.from);
  if (period.kind !== 'range') {
    return periodOf(period.kind, first, -1, { monthStart: first.getDate(), weekStart: first.getDay(), yearStart: first.getMonth() + 1 });
  }
  const back = (n: number) => toDateString(new Date(first.getFullYear(), first.getMonth(), first.getDate() - n));
  return { kind: 'range', from: back(daysIn(period)), to: back(1) };
}

/** Ngày ứng với `date` ở kỳ trước: 25/12 thành 25/11 khi xem theo tháng. Tháng trước ngắn hơn thì lấy ngày cuối tháng. */
export function sameDayBefore(kind: PeriodKind, date: Date): string {
  const [year, month, day] = [date.getFullYear(), date.getMonth(), date.getDate()];
  if (kind === 'week') return toDateString(new Date(year, month, day - 7));
  const target = month - { month: 1, quarter: 3, year: 12 }[kind];
  return toDateString(new Date(year, target, Math.min(day, new Date(year, target + 1, 0).getDate())));
}

/** Đường dẫn mở app có thể đến từ bên ngoài, nên phải kiểm tra ngày trước khi dùng. Năm 9999 làm vòng lặp qua năm 10000 không dừng, vì ngày so theo chữ. */
export function isDateString(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^(19|20|21)\d{2}-\d{2}-\d{2}$/.test(value) &&
    toDateString(fromDateString(value)) === value
  );
}
