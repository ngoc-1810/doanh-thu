// Mô hình "việc" trong lịch và cách tính việc lặp lại. File này chỉ tính toán,
// không đụng tới màn hình, cơ sở dữ liệu hay thông báo, nên kiểm thử được mà không cần điện thoại.

/** Ngày theo giờ của máy, dạng "2026-12-25". So sánh chuỗi cũng là so sánh ngày. */
export type Day = string;
/** Giờ trong ngày, dạng "07:30". */
export type Time = string;

export type Task = {
  id: number;
  title: string;
  /** Ngày làm; với việc lặp thì là ngày bắt đầu lặp. */
  day: Day;
  time: Time;
  repeat: 'none' | 'daily';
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
export function validateTask(input: Pick<Task, 'title' | 'day' | 'time'>): string | null {
  if (!input.title.trim()) return 'Hãy nhập tên việc.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.day) || toDay(toDate(input.day)) !== input.day) {
    return 'Ngày không hợp lệ.';
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)) return 'Giờ không hợp lệ.';
  return null;
}

function occurrence(task: Task, day: Day): Occurrence {
  return { task, day, at: toDate(day, task.time), done: task.doneDays.includes(day) };
}

const byTime = (a: Occurrence, b: Occurrence) => a.at.getTime() - b.at.getTime();

/** Các việc của một ngày, xếp theo giờ. */
export function occurrencesOn(tasks: Task[], day: Day): Occurrence[] {
  return tasks
    .filter((t) => (t.repeat === 'daily' ? t.day <= day : t.day === day))
    .map((t) => occurrence(t, day))
    .sort(byTime);
}

export function setDone(task: Task, day: Day, done: boolean): Task {
  const others = task.doneDays.filter((d) => d !== day);
  return { ...task, doneDays: done ? [...others, day] : others };
}

/**
 * Các việc đã đến giờ mà chưa tích, tức là đang cần nhắc.
 * Việc một lần: nhắc mãi đến khi tích. Việc hằng ngày: chỉ tính lần gần nhất,
 * vì đến lần mới thì lần cũ được thay thế (nếu không, nghỉ một tuần sẽ dồn 7 lời nhắc).
 */
export function overdue(tasks: Task[], now: Date): Occurrence[] {
  const today = toDay(now);
  return tasks
    .map((t) => {
      if (t.repeat === 'none') return occurrence(t, t.day);
      return occurrence(t, toDate(today, t.time) <= now ? today : addDays(today, -1));
    })
    .filter((o) => o.day >= o.task.day && o.at <= now && !o.done)
    .sort(byTime);
}

/** Các lần chưa tích sẽ đến giờ sau `now`, trong `days` ngày tính cả hôm nay. */
export function upcoming(tasks: Task[], now: Date, days: number): Occurrence[] {
  const today = toDay(now);
  return Array.from({ length: days }, (_, i) => occurrencesOn(tasks, addDays(today, i)))
    .flat()
    .filter((o) => o.at > now && !o.done);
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
