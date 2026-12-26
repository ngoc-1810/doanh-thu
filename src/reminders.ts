import * as Notifications from 'expo-notifications';

export const REMINDER_CHANNEL = 'nhac';
export const URGENT_CHANNEL = 'gap';
export const REMINDER_CATEGORY = 'nhac';
export const DONE_ACTION = 'hoan-thanh';

// iPhone chỉ giữ 64 thông báo hẹn giờ gần nhất, phần dư bị bỏ. Chừa 7 chỗ cho phần tổng kết thu chi.
export const MAX_PENDING = 64 - 7;

export type Reminder = {
  key: string;
  title: string;
  startAt: Date;
  /** Số lần nhắc tối đa. */
  count?: number;
  /** Khoảng cách giữa hai lần nhắc, tính bằng phút. */
  everyMinutes?: number;
  /** Việc gấp: Android reo theo âm lượng báo thức. iPhone có báo thức riêng, xem schedule/alarms.ts. */
  urgent?: boolean;
};

// Đặt và hủy chạy lần lượt: hai lời gọi chồng nhau có thể đặt trùng chuỗi, vượt giới hạn hoặc bỏ sót lần hủy.
let queue: Promise<unknown> = Promise.resolve();
function inOrder<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task);
  queue = result.catch(() => {});
  return result;
}

/**
 * Đặt sẵn một chuỗi thông báo, thay chuỗi cũ cùng key. Trả về số lần nhắc thật sự đã đặt:
 * ít hơn `count` khi gần chạm giới hạn, 0 khi mọi lần nhắc đều đã qua.
 * Nếu có lỗi giữa chừng thì không còn lần nhắc nào của key này và lỗi được ném ra.
 */
export function scheduleReminder(reminder: Reminder): Promise<number> {
  doneKeys.delete(reminder.key);
  return inOrder(async () => {
    try {
      return await scheduleNow(reminder);
    } catch (error) {
      await cancelNow(reminder.key);
      throw error;
    }
  });
}

async function scheduleNow({ key, title, startAt, count = 10, everyMinutes = 2, urgent }: Reminder): Promise<number> {
  await cancelNow(key);

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const pending = scheduled.filter((r) => r.content.data?.reminderKey);
  const times = Array.from({ length: count }, (_, i) => startAt.getTime() + i * everyMinutes * 60_000)
    .filter((time) => time > Date.now())
    .slice(0, Math.max(0, MAX_PENDING - pending.length));

  for (const time of times) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body: 'Bấm "Hoàn thành" để dừng nhắc.',
        sound: 'default',
        interruptionLevel: 'timeSensitive',
        categoryIdentifier: REMINDER_CATEGORY,
        threadIdentifier: key,
        // Android: không vuốt đi được và không tự mất khi chạm. iPhone không có tùy chọn này.
        sticky: true,
        autoDismiss: false,
        data: { reminderKey: key },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: time,
        channelId: urgent ? URGENT_CHANNEL : REMINDER_CHANNEL,
        delivery: 'alarmClock',
      },
    });
  }
  return times.length;
}

/** Hủy các lần nhắc còn lại và gỡ các thông báo đã hiện của key này, không đụng tới thông báo khác. */
export function cancelReminder(key: string): Promise<void> {
  return inOrder(() => cancelNow(key));
}

async function cancelNow(key: string): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const presented = (await Notifications.getPresentedNotificationsAsync()).map((n) => n.request);
  const mine = (r: Notifications.NotificationRequest) => r.content.data?.reminderKey === key;

  await Promise.all([
    ...scheduled.filter(mine).map((r) => Notifications.cancelScheduledNotificationAsync(r.identifier)),
    ...presented.filter(mine).map((r) => Notifications.dismissNotificationAsync(r.identifier)),
  ]);
}

const doneKeys = new Set<string>();
const listeners = new Set<(key: string) => void>();

/** Gọi khi người dùng bấm "Hoàn thành" trên thông báo. */
export async function completeReminder(key: string): Promise<void> {
  doneKeys.add(key);
  const cancelled = cancelReminder(key); // Hủy trước, để một listener lỗi không làm lời nhắc chạy tiếp.
  listeners.forEach((listener) => listener(key));
  await cancelled;
}

/**
 * Nghe nút "Hoàn thành" trên thông báo. Nút này có thể mở app từ trạng thái tắt, trước khi màn hình
 * kịp đăng ký, nên các key đã bấm được phát lại cho người nghe mới. Listener phải chịu được gọi lặp.
 */
export function onReminderDone(listener: (key: string) => void): () => void {
  listeners.add(listener);
  doneKeys.forEach((key) => listener(key));
  return () => {
    listeners.delete(listener);
  };
}
