import * as Notifications from 'expo-notifications';
import Storage from 'expo-sqlite/kv-store';

import { requestNotificationPermission, SUMMARY_CHANNEL } from '../notifications';

const KEY = 'daily-reminder'; // giờ nhắc "21:00"; không có là đang tắt
const ID = 'ghi-thu-chi'; // cùng mã thì lần đặt sau thay lần trước

export const dailyReminder = () => Storage.getItem(KEY);

/** Bật nhắc mỗi ngày lúc `time`, hoặc tắt khi null. Trả về false khi app chưa được phép gửi thông báo. */
export async function setDailyReminder(time: string | null): Promise<boolean> {
  if (time === null) {
    await Notifications.cancelScheduledNotificationAsync(ID);
    await Storage.removeItem(KEY);
    return true;
  }
  if (!(await requestNotificationPermission())) return false;
  const [hour, minute] = time.split(':').map(Number);
  // Một thông báo tự lặp nên chỉ chiếm một chỗ trong giới hạn 64 của iPhone.
  await Notifications.scheduleNotificationAsync({
    identifier: ID,
    content: {
      title: 'Hôm nay bạn đã ghi thu chi chưa?',
      body: 'Chạm để ghi các khoản trong ngày.',
      data: { url: '/thu-chi' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: SUMMARY_CHANNEL },
  });
  await Storage.setItem(KEY, time);
  return true;
}
