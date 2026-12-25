import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Transaction } from '../finance/model';
import { planReminders, REMINDER_ID_PREFIX } from './reminders';

const CHANNEL_ID = 'tong-ket'; // tạo trong src/notifications.ts

let queue: Promise<void> = Promise.resolve();

/** Thay toàn bộ thông báo tổng kết đang chờ bằng bản tính từ `transactions`. */
export function syncReminders(transactions: readonly Transaction[]): Promise<void> {
  // Chạy lần lượt để hai lần gọi sát nhau không đặt trùng hay giữ lại con số cũ.
  const run = queue.then(() => replaceReminders(transactions));
  queue = run.catch(() => {});
  return run;
}

async function replaceReminders(transactions: readonly Transaction[]) {
  if (Platform.OS === 'web') return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;

  // Chỉ hủy thông báo của phần tổng kết, không đụng tới lời nhắc lịch.
  for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
    if (identifier.startsWith(REMINDER_ID_PREFIX)) {
      await Notifications.cancelScheduledNotificationAsync(identifier);
    }
  }
  for (const { id, at, title, body, period } of planReminders(transactions, new Date())) {
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: {
        title,
        body,
        data: { url: `/tong-ket?kind=${period.kind}&date=${period.from}` },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: at,
        channelId: CHANNEL_ID,
      },
    });
  }
}
