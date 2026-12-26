import { requireOptionalNativeModule } from 'expo';

import type { Alarm } from './plan';

// Mã gốc ở modules/urgent-alarm. Android, trình duyệt và bản app cũ không có.
const native = requireOptionalNativeModule<{
  supported: boolean;
  authorize(): Promise<boolean>;
  replace(alarms: Alarm[]): Promise<void>;
}>('UrgentAlarm');

/** Đặt báo thức cho việc gấp, thay hết báo thức cũ của app. Trả về false khi người dùng chưa cho phép. Máy không có thì việc gấp vẫn nhắc bằng thông báo. */
export async function setAlarms(alarms: Alarm[]): Promise<boolean> {
  if (!native?.supported) return true;
  // Chỉ xin quyền khi có việc gấp, để người dùng hiểu vì sao app hỏi.
  if (alarms.length > 0 && !(await native.authorize())) return false;
  await native.replace(alarms);
  return true;
}
