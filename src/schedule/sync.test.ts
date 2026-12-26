import * as Notifications from 'expo-notifications';

import { requestNotificationPermission } from '../notifications';
import { addTask, deleteTask, listReminders, listTasks, saveDone, updateTask } from './store';
import { syncReminders } from './sync';

jest.mock('../db', () => jest.requireActual('./testing/fake-db'));
const mockAlarms = { supported: true, authorize: jest.fn(async () => true), replace: jest.fn(async (_: unknown[]) => {}) };
jest.mock('expo', () => ({ ...jest.requireActual('expo'), requireOptionalNativeModule: () => ({
  get supported() { return mockAlarms.supported; }, authorize: () => mockAlarms.authorize(), replace: (x: unknown[]) => mockAlarms.replace(x),
}) }));
jest.mock('../notifications', () => ({ requestNotificationPermission: jest.fn() }));

// Dùng phần nhắc thật (src/reminders.ts), chỉ giả hệ điều hành bằng __mocks__/expo-notifications.ts.
const { os } = Notifications as unknown as { os: { scheduled: any[]; presented: any[] } };
const allowed = jest.mocked(requestNotificationPermission);
const task = { title: 'Uống sữa', day: '2026-12-25', time: '09:00', repeat: 'none' as const };
const minute = (r: any) => (r.trigger.date - new Date(2026, 11, 25).getTime()) / 60_000;
const keys = () => [...new Set(os.scheduled.map((r) => r.content.data.reminderKey))];

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 25, 8), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  allowed.mockResolvedValue(true);
  for (const t of await listTasks()) await deleteTask(t.id);
  await syncReminders();
  os.scheduled = [];
  os.presented = [];
});
afterEach(() => jest.useRealTimers());

test('thêm việc thì nhắc từ đúng giờ, cách nhau 5 phút; tích hoàn thành thì hủy hết', async () => {
  await addTask(task);
  await syncReminders();
  expect(os.scheduled.length).toBeGreaterThan(1);
  expect(os.scheduled.slice(0, 3).map(minute)).toEqual([540, 545, 550]);

  jest.setSystemTime(new Date(2026, 11, 25, 9, 2));
  os.presented = [os.scheduled.shift()]; // lần đầu đã hiện lên màn hình
  const [t] = await listTasks();
  await saveDone(t.id, '2026-12-25', true);
  await syncReminders();
  expect(os).toEqual({ scheduled: [], presented: [] });
  expect(await listReminders()).toEqual([]);

  await saveDone(t.id, '2026-12-25', false); // bỏ tích thì nhắc lại
  await syncReminders();
  expect(minute(os.scheduled[0])).toBe(547);
});

test('tích việc hằng ngày chỉ hủy lời nhắc của ngày đó', async () => {
  await addTask({ ...task, repeat: 'daily' });
  await syncReminders();
  const before = keys();
  const [t] = await listTasks();
  await saveDone(t.id, '2026-12-25', true);
  await syncReminders();
  expect(keys().sort()).toEqual(before.filter((k) => k !== `schedule:${t.id}:2026-12-25`));
  expect(before).toHaveLength(7);
});

test('sửa giờ thì đặt lại, xóa việc thì hủy hết, không đụng thông báo của phần khác', async () => {
  const summary = { identifier: 'summary-week', content: { data: {} }, trigger: { date: 0 } };
  os.scheduled = [summary];
  await addTask({ ...task, repeat: 'daily' });
  await syncReminders();
  const [t] = await listTasks();
  await updateTask(t.id, { ...task, repeat: 'daily', time: '10:30' });
  await syncReminders();
  expect(minute(os.scheduled[1])).toBe(630);

  await deleteTask(t.id);
  await syncReminders();
  expect(os.scheduled).toEqual([summary]);
});

test('việc khác thay đổi không làm mất thông báo đang hiện', async () => {
  await addTask(task);
  await syncReminders();
  jest.setSystemTime(new Date(2026, 11, 25, 9, 2));
  os.presented = [os.scheduled.shift()];
  await addTask({ ...task, title: 'Tập thể thao', time: '18:00' });
  await syncReminders();
  expect(os.presented).toHaveLength(1);
});

test('gọi đồng bộ chồng nhau không đặt trùng', async () => {
  await addTask(task);
  await Promise.all([syncReminders(), syncReminders()]);
  expect(new Set(os.scheduled.map(minute)).size).toBe(os.scheduled.length);
});

test('chưa có quyền thì báo lại, có quyền rồi thì đặt', async () => {
  await addTask(task);
  allowed.mockResolvedValueOnce(false);
  expect(await syncReminders()).toBe(false);
  expect(os.scheduled).toEqual([]);
  expect(await syncReminders()).toBe(true);
  expect(os.scheduled.length).toBeGreaterThan(0);
});

test('việc gấp thì đặt báo thức; tắt Gấp hoặc tích xong thì gỡ, thông báo vẫn đặt', async () => {
  await addTask(task);
  await addTask({ ...task, title: 'Nộp bài', urgent: 1 });
  await syncReminders();
  const at = new Date(2026, 11, 25, 9).getTime();
  expect(mockAlarms.replace).toHaveBeenLastCalledWith([{ title: 'Nộp bài', at }]);
  expect(os.scheduled.filter((r) => r.trigger.channelId === 'gap').map((r) => r.content.title)).toContain('Nộp bài');
  expect(os.scheduled.some((r) => r.trigger.channelId === 'nhac')).toBe(true);

  const t = (await listTasks()).find((x) => x.urgent)!;
  await updateTask(t.id, { ...t, urgent: 0 });
  await syncReminders();
  expect(mockAlarms.replace).toHaveBeenLastCalledWith([]);
  expect(os.scheduled.some((r) => r.trigger.channelId === 'gap')).toBe(false);

  await updateTask(t.id, { ...t, urgent: 1 });
  mockAlarms.authorize.mockResolvedValueOnce(false);
  expect(await syncReminders()).toBe(false); // không cho đặt báo thức thì báo lại, nhưng vẫn có thông báo
  expect(os.scheduled.some((r) => r.trigger.channelId === 'gap')).toBe(true);
  await saveDone(t.id, '2026-12-25', true);
  await syncReminders();
  expect(mockAlarms.replace).toHaveBeenLastCalledWith([]);
});
