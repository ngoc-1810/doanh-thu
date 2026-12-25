import * as Notifications from 'expo-notifications';

import { syncReminders } from './schedule';

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getPermissionsAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
}));

const mocked = jest.mocked(Notifications);

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 25, 9) });
  jest.clearAllMocks();
  mocked.getAllScheduledNotificationsAsync.mockResolvedValue([
    { identifier: 'summary-week-2026-12-14' },
    { identifier: 'lich-1' },
  ] as Notifications.NotificationRequest[]);
});
afterEach(() => jest.useRealTimers());

const permission = (granted: boolean) =>
  mocked.getPermissionsAsync.mockResolvedValue({
    granted,
  } as Notifications.NotificationPermissionsStatus);

test('chỉ hủy thông báo tổng kết cũ, giữ nguyên lời nhắc lịch', async () => {
  permission(true);
  await syncReminders([]);
  expect(mocked.cancelScheduledNotificationAsync.mock.calls).toEqual([['summary-week-2026-12-14']]);
});

test('thông báo cuối tháng mở đúng màn hình của tháng đó', async () => {
  permission(true);
  await syncReminders([]);
  expect(mocked.scheduleNotificationAsync).toHaveBeenCalledTimes(7);
  expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith(
    expect.objectContaining({
      identifier: 'summary-month-2026-12-01',
      content: expect.objectContaining({ data: { url: '/tong-ket?kind=month&date=2026-12-01' } }),
      trigger: expect.objectContaining({ date: new Date(2026, 11, 31, 20) }),
    }),
  );
});

test('chưa có quyền thông báo thì không đặt gì', async () => {
  permission(false);
  await syncReminders([]);
  expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
});

test('đặt lỗi giữa chừng thì chưa hủy thông báo nào đang có', async () => {
  permission(true);
  mocked.scheduleNotificationAsync.mockRejectedValueOnce(new Error('lỗi hệ điều hành'));
  await expect(syncReminders([])).rejects.toThrow('lỗi hệ điều hành');
  expect(mocked.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
});
