import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { FinanceData } from '../finance/model';
import { requestNotificationPermission, SUMMARY_CHANNEL } from '../notifications';
import { DUE_ID_PREFIX, planReminders, REMINDER_ID_PREFIX } from './reminders';

let queue: Promise<void> = Promise.resolve();

/** Thay toàn bộ thông báo tổng kết và ngày hẹn đang chờ bằng bản tính từ dữ liệu hiện tại. */
export function syncReminders(data: FinanceData): Promise<void> {
  // Chạy lần lượt để hai lần gọi sát nhau không đặt trùng hay giữ lại con số cũ.
  const run = queue.then(() => replaceReminders(data));
  queue = run.catch(() => {});
  return run;
}

async function replaceReminders(data: FinanceData) {
  if (Platform.OS === 'web') return;
  const plan = planReminders(data, new Date());
  // Có ngày hẹn cần báo thì mới xin quyền, để người dùng hiểu vì sao app hỏi. Máy chỉ hỏi một lần.
  const needed = plan.some((r) => r.id.startsWith(DUE_ID_PREFIX));
  if (!(needed ? await requestNotificationPermission() : (await Notifications.getPermissionsAsync()).granted)) return;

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
