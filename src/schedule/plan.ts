import { nextOccurrence, overdue, toDay, upcoming, type Day, type Occurrence, type Task } from './model';

// iPhone chỉ giữ 64 thông báo đặt trước cho mỗi app; dành 7 chỗ cho tổng kết thu chi, 1 cho nhắc ghi, 10 cho hẹn trả nợ, ngày trả thẻ và hoá đơn.
export const BUDGET = 46;
export const EVERY_MINUTES = 5;
const MAX_PER_TASK = 12;
const MIN_PER_TASK = 3;
const MAX_DAYS = 7;
const MAX_EARLY = 10; // nhắc trước chỉ một lần mỗi việc, giữ chỗ cho lời nhắc đúng giờ
const STEP = EVERY_MINUTES * 60_000;

/** Một chuỗi nhắc: `count` lần, cách nhau EVERY_MINUTES phút, bắt đầu từ `startAt` (mili giây). */
export type Reminder = { key: string; title: string; startAt: number; count: number };

export const reminderKey = (id: number, day: Day) => `schedule:${id}:${day}`;

/** Việc gấp có khóa riêng, để bật tắt Gấp thì lời nhắc được đặt lại đúng kiểu. */
const mainKey = (o: Occurrence) => reminderKey(o.task.id, o.day) + (o.task.urgent ? ':gap' : '');
export const isUrgentKey = (key: string) => key.endsWith(':gap');

/** Lời nhắc trước giờ có khóa riêng; bấm Hoàn thành trên đó cũng là xong việc của ngày ấy. */
const earlyKey = (o: Occurrence) => `${reminderKey(o.task.id, o.day)}:truoc`;

export function parseReminderKey(key: string): { id: number; day: Day } | null {
  const m = /^schedule:(\d+):(\d{4}-\d{2}-\d{2})(?::truoc|:gap)?$/.exec(key);
  return m && { id: Number(m[1]), day: m[2] };
}

const firesAfter = (r: Reminder, now: number) =>
  Array.from({ length: r.count }, (_, i) => r.startAt + i * STEP).filter((t) => t > now).length;

/**
 * So sánh lời nhắc đang đặt với lời nhắc cần có, trả về cái cần hủy và cái cần đặt.
 * Chuỗi đang nhắc dở được giữ nguyên, để việc khác thay đổi không làm mất thông báo đang hiện.
 */
export function planReminders(tasks: Task[], nowDate: Date, existing: Reminder[]) {
  const now = nowDate.getTime();
  const late = overdue(tasks, nowDate);
  // Nhiều việc thì đặt trước ít ngày hơn, để mỗi việc vẫn được nhắc vài lần.
  let days = MAX_DAYS;
  let next = upcoming(tasks, nowDate, days);
  while (days > 2 && (late.length + next.length) * MIN_PER_TASK > BUDGET) {
    next = upcoming(tasks, nowDate, --days);
  }
  // Việc còn xa hơn khoảng trên cũng đặt trước một lần, để không mở app nhiều ngày vẫn được nhắc.
  const near = new Set(next.map((o) => o.task.id));
  const far = tasks
    .flatMap((t) => (near.has(t.id) ? [] : (nextOccurrence(t, nowDate) ?? [])))
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const early = [...next, ...far]
    .flatMap((o): Reminder[] => {
      const startAt = o.at.getTime() - (o.task.early ?? 0) * 60_000;
      if (!o.task.early || startAt <= now) return [];
      const when = toDay(new Date(startAt)) === o.day ? 'Lúc' : 'Ngày mai,';
      return [{ key: earlyKey(o), title: `${when} ${o.task.time}: ${o.task.title}`, startAt, count: 1 }];
    })
    .slice(0, MAX_EARLY);
  const room = BUDGET - early.length;
  const wanted = [...late, ...next, ...far].slice(0, room);

  const byKey = new Map(existing.map((r) => [r.key, r]));
  const running = (o: Occurrence) => {
    const r = byKey.get(mainKey(o));
    const ok = r && o.at <= nowDate && r.title === o.task.title && r.startAt <= now + STEP && firesAfter(r, now) > 0;
    return ok ? r : undefined;
  };

  let kept = wanted.flatMap((o) => running(o) ?? []);
  let left = room - kept.reduce((sum, r) => sum + firesAfter(r, now), 0);
  // Các chuỗi đang chạy chiếm hết chỗ thì chia lại từ đầu, để việc nào cũng được nhắc.
  if (left < wanted.length - kept.length) {
    kept = [];
    left = room;
  }
  const keptKeys = new Set(kept.map((r) => r.key));
  const fresh = wanted.filter((o) => !keptKeys.has(mainKey(o)));

  // Mỗi việc được số lần tối thiểu, phần dư dành cho việc gần nhất trước.
  const base = Math.min(MIN_PER_TASK, Math.floor(left / Math.max(fresh.length, 1)));
  let extra = left - base * fresh.length;
  const target = fresh.map((o): Reminder => {
    const more = Math.min(MAX_PER_TASK - base, extra);
    extra -= more;
    return {
      key: mainKey(o),
      title: o.task.title,
      startAt: o.at <= nowDate ? now + STEP : o.at.getTime(),
      count: base + more,
    };
  });
  target.push(...early);

  const same = (a: Reminder, b?: Reminder) =>
    !!b && a.title === b.title && a.startAt === b.startAt && a.count === b.count;
  const schedule = target.filter((r) => !same(r, byKey.get(r.key)));
  const stay = new Set([...keptKeys, ...target.filter((r) => same(r, byKey.get(r.key))).map((r) => r.key)]);
  return { cancel: existing.map((r) => r.key).filter((k) => !stay.has(k)), schedule };
}

export type Alarm = { title: string; at: number };
const MAX_ALARMS = 20;

/** Các lần cần reo như báo thức, gần nhất trước: 7 ngày tới, và lần kế tiếp của việc còn xa hơn. */
export function planAlarms(tasks: Task[], now: Date): Alarm[] {
  const urgent = tasks.filter((t) => t.urgent);
  const next = upcoming(urgent, now, MAX_DAYS);
  const near = new Set(next.map((o) => o.task.id));
  return [...next, ...urgent.flatMap((t) => (near.has(t.id) ? [] : (nextOccurrence(t, now) ?? [])))]
    .map((o) => ({ title: o.task.title, at: o.at.getTime() }))
    .sort((a, b) => a.at - b.at)
    .slice(0, MAX_ALARMS);
}
