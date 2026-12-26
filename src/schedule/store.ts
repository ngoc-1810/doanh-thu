import { openDb } from '../db';
import { skipDay, type Day, type Task } from './model';
import type { Reminder } from './plan';

let ready: Promise<unknown> | undefined;

async function db() {
  const conn = await openDb();
  // AUTOINCREMENT để mã việc đã xóa không bị dùng lại: khóa lời nhắc dựa vào mã này.
  ready ??= createTables(conn);
  try {
    await ready;
  } catch (error) {
    ready = undefined; // để lần gọi sau thử tạo bảng lại
    throw error;
  }
  return conn;
}

async function createTables(conn: Awaited<ReturnType<typeof openDb>>) {
  await conn.execAsync(`
    CREATE TABLE IF NOT EXISTS schedule_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      day TEXT NOT NULL,
      time TEXT NOT NULL,
      repeat TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      early INTEGER NOT NULL DEFAULT 0,
      until TEXT NOT NULL DEFAULT '',
      kind TEXT NOT NULL DEFAULT '',
      "end" TEXT NOT NULL DEFAULT '',
      skips TEXT NOT NULL DEFAULT '',
      steps TEXT NOT NULL DEFAULT '',
      pin INTEGER NOT NULL DEFAULT 0,
      urgent INTEGER NOT NULL DEFAULT 0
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
  // Máy đang dùng đã có bảng từ bản trước, nên cột mới phải thêm riêng.
  const columns = (await conn.getAllAsync<{ name: string }>('PRAGMA table_info(schedule_tasks)')).map((x) => x.name);
  if (!columns.includes('note')) await conn.execAsync("ALTER TABLE schedule_tasks ADD COLUMN note TEXT NOT NULL DEFAULT ''");
  for (const name of ['early', 'pin', 'urgent']) {
    if (!columns.includes(name)) await conn.execAsync(`ALTER TABLE schedule_tasks ADD COLUMN ${name} INTEGER NOT NULL DEFAULT 0`);
  }
  for (const name of ['until', 'kind', 'end', 'skips', 'steps']) {
    if (!columns.includes(name)) await conn.execAsync(`ALTER TABLE schedule_tasks ADD COLUMN "${name}" TEXT NOT NULL DEFAULT ''`);
  }
}

const listeners = new Set<(replaced: boolean) => void>();
/** Báo mỗi khi lịch đổi; replaced là vừa nhận thay đổi từ máy khác. */
export function onTasksChanged(listener: (replaced: boolean) => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
const changed = (replaced = false) => listeners.forEach((listener) => listener(replaced));

export type TaskInput = Omit<Task, 'id' | 'doneDays'>;

const values = (t: TaskInput) => [
  t.title.trim(), t.day, t.time, t.repeat, t.note?.trim() ?? '', t.early ?? 0, (t.repeat !== 'none' && t.until) || '', t.kind ?? '',
  t.end ?? '', (t.repeat !== 'none' && t.skips) || '', t.steps ?? '', t.pin ?? 0, t.urgent ?? 0,
];

export async function listTasks(): Promise<Task[]> {
  const conn = await db();
  const tasks = await conn.getAllAsync<Omit<Task, 'doneDays'>>('SELECT * FROM schedule_tasks');
  const done = await conn.getAllAsync<{ task_id: number; day: Day }>('SELECT * FROM schedule_done');
  return tasks.map((t) => ({ ...t, doneDays: done.filter((d) => d.task_id === t.id).map((d) => d.day) }));
}

const insert = async (id: number, t: TaskInput) =>
  (await db()).runAsync(
    'INSERT OR REPLACE INTO schedule_tasks (id, title, day, time, repeat, note, early, until, kind, "end", skips, steps, pin, urgent) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, ...values(t)],
  );

/** Trả về mã của việc vừa thêm. */
export async function addTask(t: TaskInput): Promise<number> {
  // Số riêng cho mọi máy, để hai máy cùng thêm việc rồi gộp lại không trùng.
  const id = Date.now() * 1000 + Math.floor(Math.random() * 1000);
  await insert(id, t);
  changed();
  return id;
}

export async function updateTask(id: number, t: TaskInput): Promise<void> {
  await (await db()).runAsync(
    'UPDATE schedule_tasks SET title = ?, day = ?, time = ?, repeat = ?, note = ?, early = ?, until = ?, kind = ?, "end" = ?, skips = ?, steps = ?, pin = ?, urgent = ? WHERE id = ?',
    [...values(t), id],
  );
  changed();
}

/** Dời một buổi của việc lặp: thêm việc một lần `input` rồi cho nghỉ buổi `day`. Lỗi giữa chừng thì chưa đổi gì. */
export async function moveOccurrence(task: Task, day: Day, input: TaskInput): Promise<void> {
  await (await db()).withTransactionAsync(async () => {
    await addTask(input);
    await updateTask(task.id, { ...task, skips: skipDay(task.skips, day) });
  });
}

async function removeTask(id: number) {
  const conn = await db();
  await conn.runAsync('DELETE FROM schedule_tasks WHERE id = ?', [id]);
  await conn.runAsync('DELETE FROM schedule_done WHERE task_id = ?', [id]);
}

export async function deleteTask(id: number): Promise<void> {
  await removeTask(id);
  changed();
}

/** Đưa lịch từ `before` sang `after`. Chỉ động tới việc có đổi, nên việc vừa thêm trong lúc chờ mạng vẫn còn. Lỗi giữa chừng thì chưa đổi gì. */
export async function applyTasks(before: Task[], after: Task[]): Promise<void> {
  const conn = await db();
  const old = new Map(before.map((t) => [t.id, t]));
  const kept = new Set(after.map((t) => t.id));
  await conn.withTransactionAsync(async () => {
    for (const { id } of before) if (!kept.has(id)) await removeTask(id);
    for (const t of after) {
      const was = old.get(t.id);
      if (!was || values(was).join('\u0000') !== values(t).join('\u0000')) await insert(t.id, t);
      for (const day of t.doneDays) if (!was?.doneDays.includes(day)) await setDoneRow(t.id, day, true);
      for (const day of was?.doneDays ?? []) if (!t.doneDays.includes(day)) await setDoneRow(t.id, day, false);
    }
  });
  changed(true);
}

const setDoneRow = async (id: number, day: Day, done: boolean) =>
  (await db()).runAsync(
    done
      ? 'INSERT OR IGNORE INTO schedule_done (task_id, day) VALUES (?, ?)'
      : 'DELETE FROM schedule_done WHERE task_id = ? AND day = ?',
    [id, day],
  );

export async function saveDone(id: number, day: Day, done: boolean): Promise<void> {
  await setDoneRow(id, day, done);
  changed();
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
