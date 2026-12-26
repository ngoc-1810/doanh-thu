import { requestNotificationPermission } from '../notifications';
import { cancelReminder, scheduleReminder } from '../reminders';
import { setAlarms } from './alarms';
import { EVERY_MINUTES, isUrgentKey, planAlarms, planReminders } from './plan';
import { listReminders, listTasks, removeReminder, saveReminder } from './store';

let last: Promise<unknown> = Promise.resolve();

/**
 * Đặt và hủy lời nhắc trên máy cho khớp với danh sách việc. Gọi sau mỗi thay đổi và khi mở app.
 * Trả về false khi có lời nhắc cần đặt mà app chưa được phép gửi thông báo hoặc đặt báo thức.
 */
export function syncReminders(): Promise<boolean> {
  // Xếp hàng: hai lần chạy chồng nhau có thể đặt trùng lời nhắc.
  const run = last.then(sync);
  last = run.catch(() => {});
  return run;
}

async function sync() {
  const tasks = await listTasks();
  const now = new Date();
  const { cancel, schedule } = planReminders(tasks, now, await listReminders());
  // Hủy trước để nhường chỗ trong giới hạn của iPhone.
  for (const key of cancel) {
    await cancelReminder(key);
    await removeReminder(key);
  }
  // Chỉ xin quyền khi thật sự có việc cần nhắc, để người dùng hiểu vì sao app hỏi.
  const rings = await setAlarms(planAlarms(tasks, now)).catch((e) => (console.error(e), false)); // báo thức hỏng thì vẫn phải đặt thông báo
  const allowed = schedule.length === 0 || (await requestNotificationPermission());
  if (!allowed) return false;
  for (const r of schedule) {
    // Ghi trước khi đặt: nếu app tắt giữa chừng thì lần sau vẫn biết khóa này để hủy.
    await saveReminder({ ...r, count: 0 });
    const count = await scheduleReminder({
      key: r.key,
      title: r.title,
      startAt: new Date(r.startAt),
      count: r.count,
      everyMinutes: EVERY_MINUTES,
      urgent: isUrgentKey(r.key),
    });
    await saveReminder({ ...r, count });
  }
  return rings;
}
