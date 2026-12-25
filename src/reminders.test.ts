import * as Notifications from 'expo-notifications';

import { cancelReminder, completeReminder, MAX_PENDING, onReminderDone, scheduleReminder } from './reminders';

const { os } = Notifications as unknown as { os: { scheduled: any[]; presented: any[] } };
const now = new Date('2026-01-01T08:00:00Z');
const at = (minutes: number) => new Date(now.getTime() + minutes * 60_000);
const keys = (list: any[]) => list.map((r) => r.content.data.reminderKey);

beforeEach(() => {
  jest.useFakeTimers({ now });
  os.scheduled = [];
  os.presented = [];
});
afterEach(() => jest.useRealTimers());

test('đặt chuỗi nhắc cách đều, bắt đầu đúng giờ hẹn', async () => {
  expect(await scheduleReminder({ key: 'a', title: 'Uống nước', startAt: at(5), count: 3, everyMinutes: 2 })).toBe(3);
  expect(os.scheduled.map((r) => r.trigger.date)).toEqual([5, 7, 9].map((m) => at(m).getTime()));
  expect(os.scheduled[0].content).toMatchObject({ title: 'Uống nước', interruptionLevel: 'timeSensitive' });
});

test('hoàn thành giữa chừng thì hủy lần nhắc còn lại, gỡ thông báo đã hiện, giữ việc khác', async () => {
  await scheduleReminder({ key: 'a', title: 'A', startAt: at(1), count: 3 });
  await scheduleReminder({ key: 'ab', title: 'AB', startAt: at(1), count: 2 });
  os.presented.push(os.scheduled.shift());

  await completeReminder('a');

  expect(keys(os.scheduled)).toEqual(['ab', 'ab']);
  expect(os.presented).toEqual([]);
});

test('đặt lại cùng key thì thay chuỗi cũ', async () => {
  await scheduleReminder({ key: 'a', title: 'Cũ', startAt: at(1), count: 5 });
  await scheduleReminder({ key: 'a', title: 'Mới', startAt: at(1), count: 2 });
  expect(os.scheduled.map((r) => r.content.title)).toEqual(['Mới', 'Mới']);
});

test('bỏ các lần nhắc đã qua', async () => {
  expect(await scheduleReminder({ key: 'a', title: 'A', startAt: at(-3), count: 3, everyMinutes: 2 })).toBe(1);
  expect(await scheduleReminder({ key: 'b', title: 'B', startAt: at(-60), count: 3 })).toBe(0);
});

test('không vượt giới hạn thông báo chờ và báo đúng số đã đặt', async () => {
  expect(await scheduleReminder({ key: 'a', title: 'A', startAt: at(1), count: 50 })).toBe(50);
  expect(await scheduleReminder({ key: 'b', title: 'B', startAt: at(1), count: 50 })).toBe(MAX_PENDING - 50);
  expect(await scheduleReminder({ key: 'c', title: 'C', startAt: at(1) })).toBe(0);
});

test('thông báo tổng kết không chiếm chỗ của phần nhắc', async () => {
  os.scheduled = Array.from({ length: 7 }, (_, i) => ({ identifier: `summary-${i}`, content: { data: { url: '/' } } }));
  expect(await scheduleReminder({ key: 'a', title: 'A', startAt: at(1), count: 60 })).toBe(MAX_PENDING);
});

test('màn hình đăng ký muộn vẫn nhận nút Hoàn thành, đặt lại nhắc thì không nhận lại', async () => {
  await completeReminder('a');
  const late = jest.fn();
  onReminderDone(late)();
  expect(late).toHaveBeenCalledWith('a');

  await scheduleReminder({ key: 'a', title: 'A', startAt: at(1) });
  const later = jest.fn();
  onReminderDone(later)();
  expect(later).not.toHaveBeenCalledWith('a');

  await cancelReminder('a');
  expect(os.scheduled).toEqual([]);
});

test('bấm Hoàn thành đúng lúc đang đặt lại thì vẫn dừng nhắc', async () => {
  await scheduleReminder({ key: 'a', title: 'A', startAt: at(1) });
  const rescheduling = scheduleReminder({ key: 'a', title: 'A', startAt: at(2) });
  await Promise.all([rescheduling, completeReminder('a')]);
  expect(os.scheduled).toEqual([]);
});

test('hai lời gọi cùng lúc với cùng key chỉ để lại một chuỗi', async () => {
  const again = () => scheduleReminder({ key: 'a', title: 'A', startAt: at(1), count: 3 });
  await Promise.all([again(), again()]);
  expect(os.scheduled).toHaveLength(3);
});

test('lỗi giữa chừng thì không để lại chuỗi dở dang, lần gọi sau vẫn chạy', async () => {
  const real = Notifications.scheduleNotificationAsync;
  const spy = jest.spyOn(Notifications, 'scheduleNotificationAsync');
  spy.mockImplementationOnce(real).mockRejectedValueOnce(new Error('hỏng'));
  await expect(scheduleReminder({ key: 'a', title: 'A', startAt: at(1), count: 3 })).rejects.toThrow('hỏng');
  expect(os.scheduled).toEqual([]);
  spy.mockRestore();
  expect(await scheduleReminder({ key: 'a', title: 'A', startAt: at(1), count: 3 })).toBe(3);
});

test('một listener lỗi vẫn không giữ lời nhắc chạy tiếp', async () => {
  await scheduleReminder({ key: 'a', title: 'A', startAt: at(1) });
  const stop = onReminderDone(() => {
    throw new Error('hỏng');
  });
  await completeReminder('a').catch(() => {});
  stop();
  await cancelReminder('khác'); // Chờ hàng đợi chạy xong.
  expect(os.scheduled).toEqual([]);
});
