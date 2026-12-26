import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Debt, Transaction } from '../finance/model';
import { SUMMARY_CHANNEL } from '../notifications';
import type { Starts } from './period';
import { planReminders, REMINDER_ID_PREFIX } from './reminders';

let queue: Promise<void> = Promise.resolve();

/** Thay toàn bộ thông báo tổng kết và hẹn trả nợ đang chờ bằng bản tính từ dữ liệu hiện tại. */
export function syncReminders(transactions: readonly Transaction[], debts: Debt[] = [], starts?: Starts): Promise<void> {
  // Chạy lần lượt để hai lần gọi sát nhau không đặt trùng hay giữ lại con số cũ.
  const run = queue.then(() => replaceReminders(transactions, debts, starts));
  queue = run.catch(() => {});
  return run;
}

async function replaceReminders(transactions: readonly Transaction[], debts: Debt[], starts?: Starts) {
  if (Platform.OS === 'web') return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;

  const plan = planReminders(transactions, debts, new Date(), starts);
  for (const { id, at, title, body, url } of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: {
        title,
        body,
        data: { url },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: at,
        channelId: SUMMARY_CHANNEL,
      },
    });
  }

  // Đặt trước, hủy sau: cùng id thì bản mới thay bản cũ, nên lỗi giữa chừng không làm mất thông báo.
  // Chỉ hủy thông báo của phần tổng kết, không đụng tới lời nhắc lịch.
  const planned = new Set(plan.map((r) => r.id));
  for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
    if (identifier.startsWith(REMINDER_ID_PREFIX) && !planned.has(identifier)) {
      await Notifications.cancelScheduledNotificationAsync(identifier);
    }
  }
}
