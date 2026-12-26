// Mô hình "việc" trong lịch và cách tính việc lặp lại. File này chỉ tính toán,
// không đụng tới màn hình, cơ sở dữ liệu hay thông báo, nên kiểm thử được mà không cần điện thoại.

import { toPlain } from '../finance/model';
import { lunarOf } from './lunar';

/** Ngày theo giờ của máy, dạng "2026-12-25". So sánh chuỗi cũng là so sánh ngày. */
export type Day = string;
/** Giờ trong ngày, dạng "07:30". */
export type Time = string;

/** Lặp hằng tuần kèm các thứ, 0 là chủ nhật, ví dụ "weekly:1,3,5". Hằng tháng, hằng năm thì theo ngày bắt đầu; `lunar-` là theo ngày âm của nó. */
export type Repeat = 'none' | 'daily' | 'monthly' | 'yearly' | 'lunar-monthly' | 'lunar-yearly' | `weekly:${string}`;

export type Task = {
  id: number;
  title: string;
  /** Ngày làm; với việc lặp thì là ngày bắt đầu lặp. */
  day: Day;
  time: Time;
  repeat: Repeat;
  note?: string;
  /** Nhắc thêm một lần trước giờ làm bao nhiêu phút; không có hoặc bằng 0 là không. */
  early?: number;
  /** Ngày cuối còn lặp, ví dụ ngày hết học kỳ; không có hoặc rỗng là lặp mãi. */
  until?: Day;
  /** Giờ xong, cùng ngày; không có hoặc rỗng là chỉ có giờ bắt đầu. */
  end?: Time;
  /** Những buổi nghỉ của việc lặp, các ngày cách nhau bằng dấu phẩy. */
  skips?: string;
  /** Các bước nhỏ, mỗi dòng một bước: ngày đã tích, dấu tab, tên. */
  steps?: string;
  /** Bằng 1 là đếm ngược ở Trang chủ. */
  pin?: number;
  /** Bằng 1 là việc gấp: tới giờ thì reo như báo thức. */
  urgent?: number;
  /** Nhóm việc, mã trong kinds.tsx; không có hoặc rỗng là chưa xếp nhóm. */
  kind?: string;
  /** Những ngày đã tích hoàn thành. Việc lặp được tích riêng từng ngày. */
  doneDays: Day[];
};

/** Một lần cụ thể của việc: việc lặp hằng ngày có mỗi ngày một lần. */
export type Occurrence = { task: Task; day: Day; at: Date; done: boolean };

const pad = (n: number) => String(n).padStart(2, '0');

export function toDay(date: Date): Day {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function toDate(day: Day, time: Time = '00:00'): Date {
  const [y, m, d] = day.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, min);
}

export function addDays(day: Day, n: number): Day {
  const date = toDate(day);
  date.setDate(date.getDate() + n);
  return toDay(date);
}

export const isDay = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) && toDay(toDate(day)) === day;

const isTime = (time: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

/** Trả về câu báo lỗi để hiện cho người dùng, hoặc null nếu hợp lệ. */
export function validateTask(input: Pick<Task, 'title' | 'day' | 'time' | 'repeat' | 'until' | 'end'>): string | null {
  if (!input.title.trim()) return 'Hãy nhập tên việc.';
  if (!isDay(input.day)) return 'Ngày không hợp lệ.';
  if (!isTime(input.time)) return 'Giờ không hợp lệ.';
  if (input.end && (!isTime(input.end) || input.end <= input.time)) return 'Giờ xong phải sau giờ bắt đầu.';
  if (!/^(none|daily|(lunar-)?(monthly|yearly)|weekly:[0-6](,[0-6])*)$/.test(input.repeat)) return 'Hãy chọn ít nhất một thứ trong tuần.';
  if (input.until && (!isDay(input.until) || input.until < input.day)) return 'Ngày kết thúc phải từ ngày bắt đầu trở đi.';
  return null;
}

export const weekdaysOf = (repeat: Repeat) =>
  repeat.startsWith('weekly:') ? repeat.slice(7).split(',').filter(Boolean).map(Number) : [];

const REPEAT_NAME: Partial<Record<Repeat, string>> = {
  daily: 'Hằng ngày', monthly: 'Hằng tháng', yearly: 'Hằng năm',
  'lunar-monthly': 'Hằng tháng, âm lịch', 'lunar-yearly': 'Hằng năm, âm lịch',
};

/** "Hằng ngày", "T2, T4, CN", "Hằng tháng"; việc một lần thì rỗng. */
export function repeatName(repeat: Repeat): string {
  const name = REPEAT_NAME[repeat];
  if (name) return name;
  return weekdaysOf(repeat)
    .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)) // thứ hai đứng đầu
    .map((d) => (d === 0 ? 'CN' : `T${d + 1}`))
    .join(', ');
}

const isSkipped = (task: Task, day: Day) => task.repeat !== 'none' && !!task.skips?.includes(day);
const happensOn = (task: Task, day: Day) => !isSkipped(task, day) && plannedOn(task, day);

/** Đúng ngày theo cách lặp, kể cả buổi đã cho nghỉ. */
function plannedOn(task: Task, day: Day): boolean {
  if (task.repeat === 'none') return task.day === day;
  if (day < task.day || (task.until && day > task.until)) return false;
  if (task.repeat === 'daily') return true;
  if (task.repeat.startsWith('lunar-')) {
    const start = lunarOf(task.day);
    const now = lunarOf(day);
    // Năm có tháng nhuận thì chỉ làm ở tháng chính, trừ chính ngày bắt đầu. Tháng thiếu không có ngày 30 thì làm ngày 29.
    if (task.repeat === 'lunar-yearly' && ((now.leap && day !== task.day) || now.month !== start.month)) return false;
    return now.day === start.day || (start.day === 30 && now.day === 29 && lunarOf(addDays(day, 1)).day === 1);
  }
  const date = toDate(day);
  if (task.repeat === 'monthly' || task.repeat === 'yearly') {
    if (task.repeat === 'yearly' && day.slice(5, 7) !== task.day.slice(5, 7)) return false;
    // Tháng ngắn hơn thì làm vào ngày cuối tháng.
    const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    return date.getDate() === Math.min(Number(task.day.slice(8)), lastDay);
  }
  return weekdaysOf(task.repeat).includes(date.getDay());
}

function occurrence(task: Task, day: Day): Occurrence {
  return { task, day, at: toDate(day, task.time), done: task.doneDays.includes(day) };
}

const byTime = (a: Occurrence, b: Occurrence) => a.at.getTime() - b.at.getTime();

/** Các việc của một ngày, xếp theo giờ. */
export function occurrencesOn(tasks: Task[], day: Day): Occurrence[] {
  return tasks
    .filter((t) => happensOn(t, day))
    .map((t) => occurrence(t, day))
    .sort(byTime);
}

/** Có việc khác cùng ngày, chưa xong, chung một khoảng giờ. Chỉ xét việc có giờ xong. */
export const clashes = (o: Occurrence, list: Occurrence[]) =>
  !!o.task.end && !o.done && list.some(
    (x) => x.task.id !== o.task.id && x.day === o.day && !x.done && !!x.task.end && x.task.time < o.task.end! && o.task.time < x.task.end,
  );

/** Cho nghỉ thêm một buổi của việc lặp. */
export const skipDay = (skips: string | undefined, day: Day) => [...new Set([...(skips?.split(',').filter(Boolean) ?? []), day])].sort().join(',');

export type Step = { name: string; done: Day | '' };
export const stepsOf = (steps = ''): Step[] =>
  steps.split('\n').filter(Boolean).map((line) => ({ done: line.split('\t')[0], name: line.slice(line.indexOf('\t') + 1) }));
export const stepsText = (steps: Step[]) => steps.map((s) => `${s.done}\t${s.name.trim().replace(/\s+/g, ' ')}`).join('\n');
/** Việc lặp thì mỗi buổi tích lại từ đầu. shortcut: chỉ nhớ lần tích gần nhất, cần xem lại các buổi cũ thì lưu theo từng ngày. */
export const stepDone = (task: Pick<Task, 'repeat'>, step: Step, day: Day) => (task.repeat === 'none' ? !!step.done : step.done === day);

export function setDone(task: Task, day: Day, done: boolean): Task {
  const others = task.doneDays.filter((d) => d !== day);
  return { ...task, doneDays: done ? [...others, day] : others };
}

/**
 * Các việc đã đến giờ mà chưa tích, tức là đang cần nhắc.
 * Việc một lần: nhắc mãi đến khi tích. Việc lặp lại: chỉ tính lần gần nhất,
 * vì đến lần mới thì lần cũ được thay thế (nếu không, nghỉ một tuần sẽ dồn 7 lời nhắc).
 * Việc hằng năm thì nhắc tối đa một tháng.
 */
export function overdue(tasks: Task[], now: Date): Occurrence[] {
  const today = toDay(now);
  return tasks
    .flatMap((t) => {
      if (t.repeat === 'none') return occurrence(t, t.day);
      // Hai lần của việc hằng tháng cách nhau nhiều nhất 31 ngày.
      for (let i = 0; i <= 31; i++) {
        const day = addDays(today, -i);
        // Lần gần nhất đã cho nghỉ thì thôi, không quay lại nhắc lần trước nữa.
        if (plannedOn(t, day) && toDate(day, t.time) <= now) return isSkipped(t, day) ? [] : occurrence(t, day);
      }
      return [];
    })
    .filter((o) => o.at <= now && !o.done)
    .sort(byTime);
}

/** Các lần chưa tích sẽ đến giờ sau `now`, trong `days` ngày tính cả hôm nay. */
export function upcoming(tasks: Task[], now: Date, days: number): Occurrence[] {
  const today = toDay(now);
  return Array.from({ length: days }, (_, i) => occurrencesOn(tasks, addDays(today, i)))
    .flat()
    .filter((o) => o.at > now && !o.done);
}

/** Lần chưa tích gần nhất sau `now` của một việc. Việc lặp chỉ tìm trong hai tháng tới, hằng năm thì trong 400 ngày. */
export function nextOccurrence(task: Task, now: Date): Occurrence | undefined {
  const from = task.day > toDay(now) ? task.day : toDay(now);
  const length = task.repeat.endsWith('yearly') ? 400 : 62;
  const days = task.repeat === 'none' ? [task.day] : Array.from({ length }, (_, i) => addDays(from, i));
  return days
    .filter((day) => happensOn(task, day))
    .map((day) => occurrence(task, day))
    .find((o) => o.at > now && !o.done);
}

/** Việc bật đếm ngược và số ngày còn lại, gần nhất đứng đầu. Hôm nay là 0; đã tích hoặc đã qua thì thôi. */
export function countdowns(tasks: Task[], now: Date): { task: Task; day: Day; left: number }[] {
  const today = toDate(toDay(now));
  return tasks
    .filter((t) => t.pin)
    // Tính từ trước nửa đêm, để việc hôm nay qua giờ rồi vẫn hiện tới hết ngày.
    .flatMap((t) => nextOccurrence(t, new Date(today.getTime() - 1)) ?? [])
    .sort(byTime)
    .map(({ task, day }) => ({ task, day, left: Math.round((toDate(day).getTime() - today.getTime()) / 86_400_000) }));
}

/** Tìm việc theo tên hoặc ghi chú, gõ không dấu cũng ra; `kind` rỗng là mọi nhóm. */
export function findTasks(tasks: Task[], query: string, kind: string): Task[] {
  const words = toPlain(query).split(/\s+/).filter(Boolean);
  return tasks.filter((t) => {
    const text = toPlain(`${t.title} ${t.note ?? ''}`);
    return (!kind || t.kind === kind) && words.every((word) => text.includes(word));
  });
}

/** Các ô của lịch tháng chứa `day`: trọn tuần, bắt đầu từ `weekStart` (0 là chủ nhật, 1 là thứ hai). */
export function monthGrid(day: Day, weekStart = 1): Day[] {
  const first = `${day.slice(0, 7)}-01`;
  const last = toDate(first);
  last.setMonth(last.getMonth() + 1, 0);
  const lead = (toDate(first).getDay() - weekStart + 7) % 7;
  const cells = Math.ceil((lead + last.getDate()) / 7) * 7;
  return Array.from({ length: cells }, (_, i) => addDays(first, i - lead));
}
