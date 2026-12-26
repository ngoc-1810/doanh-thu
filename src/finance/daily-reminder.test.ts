import * as Notifications from 'expo-notifications';

import { requestNotificationPermission } from '../notifications';
import { dailyReminder, setDailyReminder } from './daily-reminder';

jest.mock('../notifications', () => ({ requestNotificationPermission: jest.fn(async () => true) }));
jest.mock('expo-sqlite/kv-store', () => {
  const saved = new Map();
  return {
    __esModule: true,
    default: {
      getItem: async (key: string) => saved.get(key) ?? null,
      getAllKeys: async () => [], setItem: async (key: string, value: string) => void saved.set(key, value),
      removeItem: async (key: string) => void saved.delete(key),
    },
  };
});

const { os } = Notifications as unknown as { os: { scheduled: any[] } };

test('bật thì đặt một thông báo lặp mỗi ngày và nhớ giờ; tắt thì hủy; chưa có quyền thì không lưu', async () => {
  jest.mocked(requestNotificationPermission).mockResolvedValueOnce(false);
  expect(await setDailyReminder('20:30')).toBe(false);
  expect(await dailyReminder()).toBeNull();

  await setDailyReminder('20:30');
  expect(os.scheduled.map((r) => [r.identifier, r.trigger.type, r.trigger.hour, r.trigger.minute]))
    .toEqual([['ghi-thu-chi', 'daily', 20, 30]]);
  expect(await dailyReminder()).toBe('20:30');

  await setDailyReminder(null);
  expect(os.scheduled).toEqual([]);
  expect(await dailyReminder()).toBeNull();
});
