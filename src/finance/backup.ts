import { replaceTasks } from '../schedule/store';
import { syncReminders } from '../schedule/sync';
import { validateTask, type Task } from '../schedule/model';
import { applyRecurring, parseSaved, toDateString, type FinanceData } from './model';

/** Toàn bộ dữ liệu của app, dùng để lưu lên tài khoản. */
export type Backup = { finance: FinanceData; tasks: Task[] };

/** Việc trong lịch được cấp mã mới khi thay, nên kế hoạch chuyến đi phải trỏ theo mã mới; không có thì bỏ, để không xoá nhầm việc khác. */
export const relinkTasks = (data: FinanceData, ids: Map<number, number>): FinanceData => ({
  ...data,
  books: data.books?.map((b) => ({ ...b, data: relinkTasks(b.data, ids) })),
  events: data.events?.map((e) => ({
    ...e,
    plan: e.plan?.map((x) => ({ ...x, taskId: x.taskId === undefined ? undefined : ids.get(x.taskId) })),
  })),
});

/** Thay dữ liệu trên máy. Lịch thay trước: hỏng ở bước này thì thu chi cũng chưa đổi gì. */
export async function applyBackup(next: Backup, update: (change: () => FinanceData) => void): Promise<FinanceData> {
  const ids = await replaceTasks(next.tasks);
  const finance = applyRecurring(relinkTasks(next.finance, ids), toDateString(new Date()));
  update(() => finance);
  syncReminders().catch(console.error); // tab Lịch sẽ báo nếu chưa đặt được lời nhắc
  return finance;
}

export function parseBackup(text: string): Backup {
  try {
    const saved = JSON.parse(text);
    if (!saved.tasks.every(isTask)) throw new Error();
    return { finance: parseSaved(JSON.stringify(saved.finance)), tasks: saved.tasks };
  } catch {
    throw new Error('Bản trên tài khoản bị hỏng hoặc do app mới hơn lưu. Hãy cập nhật app. Dữ liệu trên máy không đổi.');
  }
}

const isTask = (t: Task) =>
  validateTask(t) === null && t.doneDays.every((d) => typeof d === 'string') &&
  typeof (t.note ?? '') === 'string' && typeof (t.kind ?? '') === 'string' && typeof (t.skips ?? '') === 'string' && typeof (t.steps ?? '') === 'string' && Number.isInteger(t.pin ?? 0) && Number.isInteger(t.early ?? 0) && (t.early ?? 0) >= 0;
