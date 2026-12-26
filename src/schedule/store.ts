import { openDb } from '../db';
import type { Day, Task } from './model';
import type { Reminder } from './plan';

let ready: Promise<unknown> | undefined;

async function db() {
  const conn = await openDb();
  // AUTOINCREMENT để mã việc đã xóa không bị dùng lại: khóa lời nhắc dựa vào mã này.
  ready ??= conn.execAsync(`
    CREATE TABLE IF NOT EXISTS schedule_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      day TEXT NOT NULL,
      time TEXT NOT NULL,
      repeat TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS schedule_done (
      task_id INTEGER NOT NULL,
      day TEXT NOT NULL,
      PRIMARY KEY (task_id, day)
    );
    CREATE TABLE IF NOT EXISTS schedule_reminders (
      key TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      startAt INTEGER NOT NULL,
      count INTEGER NOT NULL
    );
  `);
  try {
    await ready;
  } catch (error) {
    ready = undefined; // để lần gọi sau thử tạo bảng lại
    throw error;
  }
  return conn;
}

export type TaskInput = Omit<Task, 'id' | 'doneDays'>;

export async function listTasks(): Promise<Task[]> {
  const conn = await db();
  const tasks = await conn.getAllAsync<Omit<Task, 'doneDays'>>('SELECT * FROM schedule_tasks');
  const done = await conn.getAllAsync<{ task_id: number; day: Day }>('SELECT * FROM schedule_done');
  return tasks.map((t) => ({ ...t, doneDays: done.filter((d) => d.task_id === t.id).map((d) => d.day) }));
}

/** Trả về mã của việc vừa thêm. */
export async function addTask(t: TaskInput): Promise<number> {
  const { lastInsertRowId } = await (await db()).runAsync(
    'INSERT INTO schedule_tasks (title, day, time, repeat) VALUES (?, ?, ?, ?)',
    [t.title.trim(), t.day, t.time, t.repeat],
  );
  return lastInsertRowId;
}

export async function updateTask(id: number, t: TaskInput): Promise<void> {
  await (await db()).runAsync(
    'UPDATE schedule_tasks SET title = ?, day = ?, time = ?, repeat = ? WHERE id = ?',
    [t.title.trim(), t.day, t.time, t.repeat, id],
  );
}

export async function deleteTask(id: number): Promise<void> {
  const conn = await db();
  await conn.runAsync('DELETE FROM schedule_tasks WHERE id = ?', [id]);
  await conn.runAsync('DELETE FROM schedule_done WHERE task_id = ?', [id]);
}

/** Thay toàn bộ lịch bằng bản sao lưu. Việc được cấp mã mới để lời nhắc cũ không bị nhầm là của việc mới; trả về mã cũ sang mã mới. */
export async function replaceTasks(tasks: Task[]): Promise<Map<number, number>> {
  const conn = await db();
  const ids = new Map<number, number>();
  // Lỗi giữa chừng thì lịch cũ còn nguyên.
  await conn.withTransactionAsync(async () => {
    await conn.execAsync('DELETE FROM schedule_tasks; DELETE FROM schedule_done;');
    for (const t of tasks) {
      const id = await addTask(t);
      ids.set(t.id, id);
      for (const day of t.doneDays) await saveDone(id, day, true);
    }
  });
  return ids;
}

export async function saveDone(id: number, day: Day, done: boolean): Promise<void> {
  await (await db()).runAsync(
    done
      ? 'INSERT OR IGNORE INTO schedule_done (task_id, day) VALUES (?, ?)'
      : 'DELETE FROM schedule_done WHERE task_id = ? AND day = ?',
    [id, day],
  );
}

/** Những chuỗi nhắc đang đặt trên máy, ghi lại để biết cái nào cần hủy. */
export async function listReminders(): Promise<Reminder[]> {
  return (await db()).getAllAsync<Reminder>('SELECT * FROM schedule_reminders');
}

export async function saveReminder(r: Reminder): Promise<void> {
  await (await db()).runAsync(
    'INSERT OR REPLACE INTO schedule_reminders (key, title, startAt, count) VALUES (?, ?, ?, ?)',
    [r.key, r.title, r.startAt, r.count],
  );
}

export async function removeReminder(key: string): Promise<void> {
  await (await db()).runAsync('DELETE FROM schedule_reminders WHERE key = ?', [key]);
}
