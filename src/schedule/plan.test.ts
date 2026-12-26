import { setDone, type Task } from './model';
import { BUDGET, parseReminderKey, planAlarms, planReminders, reminderKey, type Reminder } from './plan';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);
const make = (id: number, over: Partial<Task> = {}): Task => ({
  id, title: `Việc ${id}`, day: '2026-12-25', time: '09:00', repeat: 'none', doneDays: [], ...over,
});
const total = (list: Reminder[]) => list.reduce((s, r) => s + r.count, 0);

test('khóa lời nhắc đọc ngược lại được, bỏ qua khóa của phần khác', () => {
  expect(parseReminderKey(reminderKey(12, '2026-12-25'))).toEqual({ id: 12, day: '2026-12-25' });
  expect(parseReminderKey('summary-week')).toBeNull();
});

test('chạy lại khi không có gì đổi thì không đặt hay hủy gì', () => {
  const tasks = [make(1), make(2, { repeat: 'daily' })];
  const { schedule } = planReminders(tasks, at(25, 8), []);
  expect(planReminders(tasks, at(25, 8), schedule)).toEqual({ cancel: [], schedule: [] });
});

test('đang nhắc dở thì giữ nguyên, hết chuỗi mà chưa tích thì nhắc tiếp', () => {
  const tasks = [make(1)];
  const { schedule } = planReminders(tasks, at(25, 8), []);
  expect(planReminders(tasks, at(25, 9, 7), schedule)).toEqual({ cancel: [], schedule: [] });
  const again = planReminders(tasks, at(25, 12), schedule);
  expect(again.cancel).toEqual([schedule[0].key]);
  expect(again.schedule[0].startAt).toBe(at(25, 12, 5).getTime());
});

test('tích, xóa hoặc đổi giờ thì hủy chuỗi cũ', () => {
  const { schedule } = planReminders([make(1)], at(25, 8), []);
  const key = schedule[0].key;
  expect(planReminders([setDone(make(1), '2026-12-25', true)], at(25, 9, 7), schedule)).toEqual({ cancel: [key], schedule: [] });
  expect(planReminders([], at(25, 8), schedule)).toEqual({ cancel: [key], schedule: [] });
  const moved = planReminders([make(1, { time: '10:00' })], at(25, 8), schedule);
  expect(moved.cancel).toEqual([key]);
  expect(moved.schedule[0].startAt).toBe(at(25, 10).getTime());
});

test('dời giờ từ tương lai về quá khứ thì nhắc ngay, không chờ giờ cũ', () => {
  const { schedule } = planReminders([make(1, { time: '15:00' })], at(25, 10), []);
  const moved = planReminders([make(1, { time: '09:00' })], at(25, 10), schedule);
  expect(moved.schedule[0].startAt).toBe(at(25, 10, 5).getTime());
});

test.each([1, 3, 8, 20, 80])('với %i việc hằng ngày: không vượt giới hạn, việc nào được đặt cũng nhắc ít nhất một lần', (n) => {
  const tasks = Array.from({ length: n }, (_, i) => make(i + 1, { repeat: 'daily' }));
  const { schedule } = planReminders(tasks, at(25, 8), []);
  expect(total(schedule)).toBeLessThanOrEqual(BUDGET);
  expect(Math.min(...schedule.map((r) => r.count))).toBeGreaterThanOrEqual(1);
  expect(new Set(schedule.map((r) => parseReminderKey(r.key)!.id)).size).toBe(Math.min(n, BUDGET));
});

test('các chuỗi đang chạy chiếm hết chỗ thì việc mới vẫn được nhắc', () => {
  const old = [1, 2, 3, 4, 5].map((id) => make(id));
  const { schedule } = planReminders(old, at(25, 8), []);
  const many = [...old, ...Array.from({ length: 20 }, (_, i) => make(10 + i, { time: '11:00' }))];
  const next = planReminders(many, at(25, 9, 1), schedule);
  const added = next.schedule.filter((r) => parseReminderKey(r.key)!.id >= 10);
  expect(added).toHaveLength(20);
  expect(Math.min(...added.map((r) => r.count))).toBeGreaterThanOrEqual(1);
});

test('việc còn xa vẫn được đặt trước, mỗi việc một lần gần nhất', () => {
  const tasks = [make(1, { repeat: 'monthly', day: '2026-11-20' }), make(2, { day: '2027-06-01' }), make(3)];
  const { schedule } = planReminders(tasks, at(25, 8), []);
  expect(schedule.map((r) => r.key)).toEqual([
    reminderKey(1, '2026-12-20'), reminderKey(3, '2026-12-25'), reminderKey(1, '2027-01-20'), reminderKey(2, '2027-06-01'),
  ]);
});

test('nhắc trước: một lần, khóa riêng, qua giờ hoặc tích xong thì thôi', () => {
  const task = make(1, { early: 60 });
  const { schedule } = planReminders([task], at(25, 7), []);
  const early = schedule.find((r) => r.key.endsWith(':truoc'))!;
  expect(early).toMatchObject({ title: 'Lúc 09:00: Việc 1', startAt: at(25, 8).getTime(), count: 1 });
  expect(parseReminderKey(early.key)).toEqual({ id: 1, day: '2026-12-25' });
  expect(planReminders([task], at(25, 7), schedule)).toEqual({ cancel: [], schedule: [] });
  expect(planReminders([task], at(25, 8, 30), schedule).cancel).toContain(early.key);
  expect(planReminders([setDone(task, '2026-12-25', true)], at(25, 7), schedule).cancel).toHaveLength(2);
  const far = planReminders([make(2, { early: 1440, day: '2027-02-10' })], at(25, 7), []).schedule;
  expect(far.map((r) => r.title)).toContain('Ngày mai, 09:00: Việc 2');
});

test.each([5, 20, 80])('%i việc hằng ngày đều nhắc trước vẫn không vượt giới hạn', (n) => {
  const tasks = Array.from({ length: n }, (_, i) => make(i + 1, { repeat: 'daily', early: 10 }));
  const { schedule } = planReminders(tasks, at(25, 8), []);
  expect(total(schedule)).toBeLessThanOrEqual(BUDGET);
  expect(schedule.every((r) => r.count >= 1)).toBe(true);
});

test('báo thức: lặp thì đủ 7 ngày, việc xa vẫn có, việc đã tích hay đã qua thì không', () => {
  const tasks = [
    make(1, { urgent: 1, repeat: 'daily', doneDays: ['2026-12-26'] }), make(2, { urgent: 1, day: '2027-01-20' }), make(3), make(4, { urgent: 1, day: '2026-12-20' }),
  ];
  const alarms = planAlarms(tasks, at(25, 10));
  expect(alarms.map((x) => new Date(x.at).getDate())).toEqual([27, 28, 29, 30, 31, 20]);
  expect(parseReminderKey('schedule:12:2026-12-25:gap')).toEqual({ id: 12, day: '2026-12-25' });
});
