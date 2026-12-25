// Mô hình "việc" trong lịch và cách tính việc lặp lại. File này chỉ tính toán,
// không đụng tới màn hình, cơ sở dữ liệu hay thông báo, nên kiểm thử được mà không cần điện thoại.

/** Ngày theo giờ của máy, dạng "2026-12-25". So sánh chuỗi cũng là so sánh ngày. */
export type Day = string;
/** Giờ trong ngày, dạng "07:30". */
export type Time = string;

/** Lặp hằng tuần kèm các thứ, 0 là chủ nhật, ví dụ "weekly:1,3,5". Hằng tháng thì theo số ngày của ngày bắt đầu. */
export type Repeat = 'none' | 'daily' | 'monthly' | `weekly:${string}`;

export type Task = {
  id: number;
  title: string;
  /** Ngày làm; với việc lặp thì là ngày bắt đầu lặp. */
  day: Day;
  time: Time;
  repeat: Repeat;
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

/** Trả về câu báo lỗi để hiện cho người dùng, hoặc null nếu hợp lệ. */
export function validateTask(input: Pick<Task, 'title' | 'day' | 'time' | 'repeat'>): string | null {
  if (!input.title.trim()) return 'Hãy nhập tên việc.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.day) || toDay(toDate(input.day)) !== input.day) {
    return 'Ngày không hợp lệ.';
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)) return 'Giờ không hợp lệ.';
  if (!/^(none|daily|monthly|weekly:[0-6](,[0-6])*)$/.test(input.repeat)) return 'Hãy chọn ít nhất một thứ trong tuần.';
  return null;
}

export const weekdaysOf = (repeat: Repeat) =>
  repeat.startsWith('weekly:') ? repeat.slice(7).split(',').filter(Boolean).map(Number) : [];

/** "Hằng ngày", "T2, T4, CN", "Hằng tháng"; việc một lần thì rỗng. */
export function repeatName(repeat: Repeat): string {
  if (repeat === 'daily') return 'Hằng ngày';
  if (repeat === 'monthly') return 'Hằng tháng';
  return weekdaysOf(repeat)
    .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)) // thứ hai đứng đầu
    .map((d) => (d === 0 ? 'CN' : `T${d + 1}`))
    .join(', ');
}

function happensOn(task: Task, day: Day): boolean {
  if (task.repeat === 'none') return task.day === day;
  if (day < task.day) return false;
  if (task.repeat === 'daily') return true;
  const date = toDate(day);
  if (task.repeat === 'monthly') {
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

export function setDone(task: Task, day: Day, done: boolean): Task {
  const others = task.doneDays.filter((d) => d !== day);
  return { ...task, doneDays: done ? [...others, day] : others };
}

/**
 * Các việc đã đến giờ mà chưa tích, tức là đang cần nhắc.
 * Việc một lần: nhắc mãi đến khi tích. Việc lặp lại: chỉ tính lần gần nhất,
 * vì đến lần mới thì lần cũ được thay thế (nếu không, nghỉ một tuần sẽ dồn 7 lời nhắc).
 */
export function overdue(tasks: Task[], now: Date): Occurrence[] {
  const today = toDay(now);
  return tasks
    .flatMap((t) => {
      if (t.repeat === 'none') return occurrence(t, t.day);
      // Hai lần của việc hằng tháng cách nhau nhiều nhất 31 ngày.
      for (let i = 0; i <= 31; i++) {
        const day = addDays(today, -i);
        if (happensOn(t, day) && toDate(day, t.time) <= now) return occurrence(t, day);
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

/** Lần chưa tích gần nhất sau `now` của một việc. Việc lặp chỉ tìm trong hai tháng tới. */
export function nextOccurrence(task: Task, now: Date): Occurrence | undefined {
  const today = toDay(now);
  const days = task.repeat === 'none' ? [task.day] : Array.from({ length: 62 }, (_, i) => addDays(today, i));
  return days
    .filter((day) => happensOn(task, day))
    .map((day) => occurrence(task, day))
    .find((o) => o.at > now && !o.done);
}

/** Các ô của lịch tháng chứa `day`: trọn tuần, từ thứ hai đến chủ nhật. */
export function monthGrid(day: Day): Day[] {
  const first = `${day.slice(0, 7)}-01`;
  const last = toDate(first);
  last.setMonth(last.getMonth() + 1, 0);
  const lead = (toDate(first).getDay() + 6) % 7;
  const cells = Math.ceil((lead + last.getDate()) / 7) * 7;
  return Array.from({ length: cells }, (_, i) => addDays(first, i - lead));
}
