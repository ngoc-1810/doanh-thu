import { validateTask, type Task } from '../schedule/model';
import { parseSaved, type FinanceData } from './model';

/** Toàn bộ dữ liệu của app, dùng để lưu lên tài khoản. */
export type Backup = { finance: FinanceData; tasks: Task[] };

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
  Number.isInteger(t.id) && validateTask(t) === null && t.doneDays.every((d) => typeof d === 'string') &&
  typeof (t.note ?? '') === 'string' && typeof (t.kind ?? '') === 'string' && typeof (t.skips ?? '') === 'string' && typeof (t.steps ?? '') === 'string' && Number.isInteger(t.pin ?? 0) && Number.isInteger(t.urgent ?? 0) && Number.isInteger(t.early ?? 0) && (t.early ?? 0) >= 0;
