import { DatabaseSync } from 'node:sqlite';

import { addTask, listTasks, updateTask } from './store';

const mockDb = new DatabaseSync(':memory:');
jest.mock('../db', () => ({
  openDb: async () => ({
    execAsync: async (sql: string) => mockDb.exec(sql),
    runAsync: async (sql: string, args: (string | number)[]) => ({ lastInsertRowId: Number(mockDb.prepare(sql).run(...args).lastInsertRowid) }),
    getAllAsync: async (sql: string) => mockDb.prepare(sql).all().map((r) => ({ ...r })),
  }),
}));

test('máy có bảng từ bản cũ: việc cũ còn nguyên, thêm được ghi chú và nhắc trước', async () => {
  mockDb.exec(`
    CREATE TABLE schedule_tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, day TEXT NOT NULL, time TEXT NOT NULL, repeat TEXT NOT NULL);
    INSERT INTO schedule_tasks (title, day, time, repeat) VALUES ('Uống sữa', '2026-12-25', '09:00', 'daily');
  `);
  const old = { title: 'Uống sữa', day: '2026-12-25', time: '09:00', repeat: 'daily' as const };
  expect(await listTasks()).toEqual([{ ...old, id: 1, note: '', early: 0, until: '', kind: '', end: '', skips: '', steps: '', pin: 0, urgent: 0, doneDays: [] }]);
  await updateTask(1, { ...old, note: ' Loại ít đường ', early: 60 });
  const added = await addTask({ ...old, until: '2027-01-15', kind: 'hoc', end: '10:00', skips: '2026-12-28', steps: '\tĐọc bài', pin: 1, urgent: 1 });
  expect((await listTasks()).map((t) => [t.id, t.note, t.early, t.until, t.kind, t.end, t.skips, t.steps, t.pin, t.urgent])).toEqual([
    [1, 'Loại ít đường', 60, '', '', '', '', '', 0, 0], [added, '', 0, '2027-01-15', 'hoc', '10:00', '2026-12-28', '\tĐọc bài', 1, 1],
  ]);
  await updateTask(added, { ...old, repeat: 'none', until: '2027-01-15' }); // thôi lặp thì bỏ ngày kết thúc
  expect((await listTasks())[1].until).toBe('');
});
