import { toDateString } from '../finance/model';

export type PeriodKind = 'week' | 'month' | 'quarter' | 'year';

/** Kỳ dài thì biểu đồ chia theo tháng, kỳ ngắn chia theo ngày. */
export const isMonthly = (kind: PeriodKind) => kind === 'quarter' || kind === 'year';

/** Một kỳ tổng kết. `from` và `to` là ngày địa phương YYYY-MM-DD, cả hai đều nằm trong kỳ. */
export type Period = { kind: PeriodKind; from: string; to: string };

// TỰ ĐOÁN: tuần bắt đầu từ thứ Hai (0 = Chủ nhật, 1 = thứ Hai).
export const WEEK_START: number = 1;

/** Đổi YYYY-MM-DD thành Date theo giờ của máy. */
export function fromDateString(date: string, hour = 0): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day, hour);
}

/** Kỳ chứa `date`, dịch đi `offset` kỳ (-1 là kỳ trước, 1 là kỳ sau). */
export function periodOf(kind: PeriodKind, date: Date, offset = 0): Period {
  const year = date.getFullYear();
  const month = date.getMonth();
  if (kind === 'month') {
    return {
      kind,
      from: toDateString(new Date(year, month + offset, 1)),
      // Ngày 0 của tháng sau chính là ngày cuối của tháng này.
      to: toDateString(new Date(year, month + offset + 1, 0)),
    };
  }
  if (kind === 'quarter') {
    const first = month - (month % 3) + offset * 3;
    return { kind, from: toDateString(new Date(year, first, 1)), to: toDateString(new Date(year, first + 3, 0)) };
  }
  if (kind === 'year') {
    return { kind, from: toDateString(new Date(year + offset, 0, 1)), to: toDateString(new Date(year + offset, 11, 31)) };
  }
  const daysIntoWeek = (date.getDay() - WEEK_START + 7) % 7;
  const first = date.getDate() - daysIntoWeek + offset * 7;
  return {
    kind,
    from: toDateString(new Date(year, month, first)),
    to: toDateString(new Date(year, month, first + 6)),
  };
}

/** Ngày ứng với `date` ở kỳ trước: 25/12 thành 25/11 khi xem theo tháng. Tháng trước ngắn hơn thì lấy ngày cuối tháng. */
export function sameDayBefore(kind: PeriodKind, date: Date): string {
  const [year, month, day] = [date.getFullYear(), date.getMonth(), date.getDate()];
  if (kind === 'week') return toDateString(new Date(year, month, day - 7));
  const target = month - { month: 1, quarter: 3, year: 12 }[kind];
  return toDateString(new Date(year, target, Math.min(day, new Date(year, target + 1, 0).getDate())));
}

/** Đường dẫn mở app có thể đến từ bên ngoài, nên phải kiểm tra ngày trước khi dùng. */
export function isDateString(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    toDateString(fromDateString(value)) === value
  );
}
