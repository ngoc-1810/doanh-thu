// Bản giả của hệ điều hành cho kiểm thử (Jest tự dùng): giữ thông báo đang chờ và thông báo đang hiện.
let nextId = 0;

export const os = { scheduled: [] as any[], presented: [] as any[] };

export const SchedulableTriggerInputTypes = { DATE: 'date', DAILY: 'daily' };
export const AndroidImportance = { DEFAULT: 5, MAX: 7 };
export const AndroidAudioUsage = { ALARM: 4 };

export const getPermissionsAsync = async () => ({ granted: true });
export const setNotificationChannelAsync = async () => null;
export const setNotificationCategoryAsync = async () => null;
export const getAllScheduledNotificationsAsync = async () => [...os.scheduled];
export const getPresentedNotificationsAsync = async () => os.presented.map((request) => ({ request }));
export const scheduleNotificationAsync = async (request: any) => {
  const identifier = `id-${nextId++}`;
  os.scheduled.push({ identifier, ...request });
  return identifier;
};
export const cancelScheduledNotificationAsync = async (id: string) => {
  os.scheduled = os.scheduled.filter((r) => r.identifier !== id);
};
export const dismissNotificationAsync = async (id: string) => {
  os.presented = os.presented.filter((r) => r.identifier !== id);
};
export const useLastNotificationResponse = () => null;
export const setNotificationHandler = () => {};
