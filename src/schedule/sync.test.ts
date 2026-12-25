import type { DatabaseSync } from 'node:sqlite';

import { cancelReminder, scheduleReminder } from '../reminders';
import { addTask, deleteTask, listReminders, listTasks, saveDone, updateTask } from './store';
import { syncReminders } from './sync';

// Chạy câu lệnh SQL thật trên SQLite có sẵn của Node, thay cho expo-sqlite vốn cần điện thoại.
jest.mock('../db', () => {
  const sqlite = process.getBuiltinModule('node:sqlite');
  const db: DatabaseSync = new sqlite.DatabaseSync(':memory:');
  const conn = {
    execAsync: async (sql: string) => db.exec(sql),
    runAsync: async (sql: string, args: (string | number)[]) => db.prepare(sql).run(...args),
    getAllAsync: async (sql: string) => db.prepare(sql).all().map((r) => ({ ...r })),
  };
  return { openDb: async () => conn };
});
jest.mock('../reminders', () => ({ scheduleReminder: jest.fn(), cancelReminder: jest.fn() }));

const schedule = jest.mocked(scheduleReminder);
const cancel = jest.mocked(cancelReminder);
const task = { title: 'Uống sữa', day: '2026-12-25', time: '09:00', repeat: 'none' as const };

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 25, 8), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  schedule.mockReset().mockImplementation(async (r) => r.count ?? 1);
  cancel.mockReset().mockResolvedValue(undefined);
  for (const t of await listTasks()) await deleteTask(t.id);
  await syncReminders();
  jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

test('thêm việc thì đặt nhắc đúng giờ, tích hoàn thành thì hủy', async () => {
  await addTask(task);
  await syncReminders();
  const [t] = await listTasks();
  const key = `schedule:${t.id}:2026-12-25`;
  expect(schedule).toHaveBeenCalledTimes(1);
  expect(schedule.mock.calls[0][0]).toMatchObject({ key, title: 'Uống sữa', startAt: new Date(2026, 11, 25, 9), everyMinutes: 5 });

  await saveDone(t.id, '2026-12-25', true);
  await syncReminders();
  expect(cancel.mock.calls).toEqual([[key]]);
  expect(await listReminders()).toEqual([]);

  await saveDone(t.id, '2026-12-25', false); // bỏ tích thì nhắc lại
  await syncReminders();
  expect(schedule).toHaveBeenCalledTimes(2);
});

test('tích việc hằng ngày chỉ hủy lời nhắc của ngày đó', async () => {
  await addTask({ ...task, repeat: 'daily' });
  await syncReminders();
  const before = await listReminders();
  const [t] = await listTasks();
  await saveDone(t.id, '2026-12-25', true);
  await syncReminders();
  const left = (await listReminders()).map((r) => r.key);
  expect(left).not.toContain(`schedule:${t.id}:2026-12-25`);
  expect(left).toHaveLength(before.length - 1);
});

test('sửa giờ thì đặt lại, xóa việc thì hủy hết', async () => {
  await addTask({ ...task, repeat: 'daily' });
  await syncReminders();
  const [t] = await listTasks();
  await updateTask(t.id, { ...task, repeat: 'daily', time: '10:30' });
  await syncReminders();
  expect(schedule.mock.lastCall![0].startAt.getHours()).toBe(10);

  cancel.mockClear();
  const count = (await listReminders()).length;
  await deleteTask(t.id);
  await syncReminders();
  expect(cancel).toHaveBeenCalledTimes(count);
  expect(await listReminders()).toEqual([]);
});

test('gọi đồng bộ chồng nhau không đặt trùng', async () => {
  await addTask(task);
  await Promise.all([syncReminders(), syncReminders()]);
  expect(schedule).toHaveBeenCalledTimes(1);
});

test('đặt lỗi thì lần sau thử lại', async () => {
  await addTask(task);
  schedule.mockRejectedValueOnce(new Error('chưa có quyền'));
  await expect(syncReminders()).rejects.toThrow('chưa có quyền');
  await syncReminders();
  expect(schedule).toHaveBeenCalledTimes(2);
  expect((await listReminders())[0].count).toBeGreaterThan(0);
});
