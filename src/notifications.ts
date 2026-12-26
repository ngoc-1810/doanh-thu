import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { completeReminder, DONE_ACTION, REMINDER_CATEGORY, REMINDER_CHANNEL, URGENT_CHANNEL } from '@/reminders';

export const SUMMARY_CHANNEL = 'tong-ket';

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  await setUpNotifications(); // Android 13+ chỉ hiện hộp xin quyền khi đã có kênh thông báo.
  const current = await Notifications.getPermissionsAsync();
  return current.granted || (await Notifications.requestPermissionsAsync()).granted;
}

async function setUpNotifications() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
      name: 'Nhắc lịch',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 500, 250, 500],
    });
    await Notifications.setNotificationChannelAsync(URGENT_CHANNEL, {
      name: 'Việc gấp',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 800, 300, 800, 300, 800],
      bypassDnd: true,
      audioAttributes: { usage: Notifications.AndroidAudioUsage.ALARM }, // reo cả khi máy để im lặng
    });
    await Notifications.setNotificationChannelAsync(SUMMARY_CHANNEL, {
      name: 'Tổng kết thu chi',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  // Nút mở app rồi mới xử lý: khi app đã bị tắt hẳn, xử lý ngầm không chắc chạy.
  await Notifications.setNotificationCategoryAsync(REMINDER_CATEGORY, [
    { identifier: DONE_ACTION, buttonTitle: 'Hoàn thành', options: { opensAppToForeground: true } },
  ]);
}

/** Gắn một lần ở gốc app. Không dùng trên web vì expo-notifications không hỗ trợ web. */
export function NotificationHandler() {
  const response = Notifications.useLastNotificationResponse();

  useEffect(() => {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    setUpNotifications().catch(console.error);
  }, []);

  useEffect(() => {
    if (!response) return;
    // Xóa để lần mở màn hình sau không xử lý lại cùng một lần chạm.
    Notifications.clearLastNotificationResponse();
    const { reminderKey, url } = response.notification.request.content.data ?? {};
    if (response.actionIdentifier === DONE_ACTION && typeof reminderKey === 'string') {
      completeReminder(reminderKey).catch(console.error);
    } else if (typeof url === 'string') {
      router.navigate(url as Href);
    }
  }, [response]);

  return null;
}
