import { openDb } from '../db';
import { addTask, applyTasks, deleteTask, listTasks, moveOccurrence, saveDone } from './store';

jest.mock('../db', () => jest.requireActual('./testing/fake-db'));

test('tạo bảng lỗi một lần thì lần sau thử lại được', async () => {
  const conn = await openDb();
  jest.spyOn(conn, 'execAsync').mockRejectedValueOnce(new Error('ổ đĩa bận'));
  await expect(listTasks()).rejects.toThrow('ổ đĩa bận');
  await expect(listTasks()).resolves.toEqual([]);
});

test('dời một buổi: thêm việc một lần và cho nghỉ buổi cũ; lỗi giữa chừng thì không đổi gì', async () => {
  const lesson = { title: 'Học', day: '2026-12-07', time: '07:30', repeat: 'weekly:1' as const, skips: '2026-12-14' };
  const id = await addTask(lesson);
  const task = (await listTasks()).find((t) => t.id === id)!;
  const makeup = { ...lesson, day: '2026-12-23', repeat: 'none' as const, skips: '' };
  const conn = await openDb();
  const run = conn.runAsync;
  jest.spyOn(conn, 'runAsync').mockImplementation(async (sql, args) => {
    if (sql.startsWith('UPDATE')) throw new Error('ổ đĩa bận');
    return run(sql, args);
  });
  await expect(moveOccurrence(task, '2026-12-21', makeup)).rejects.toThrow('ổ đĩa bận');
  expect(await listTasks()).toEqual([task]);
  jest.restoreAllMocks();
  await moveOccurrence(task, '2026-12-21', makeup);
  expect((await listTasks()).map((t) => [t.day, t.repeat, t.skips])).toEqual([
    ['2026-12-07', 'weekly:1', '2026-12-14,2026-12-21'], ['2026-12-23', 'none', ''],
  ]);
});

test('nhận lịch từ máy khác: chỉ đổi việc có khác, việc vừa thêm lúc chờ mạng vẫn còn, số của việc giữ nguyên', async () => {
  for (const t of await listTasks()) await deleteTask(t.id);
  const base = { day: '2026-12-25', time: '09:00', repeat: 'daily' as const };
  const [milk, gym] = [await addTask({ ...base, title: 'Sữa' }), await addTask({ ...base, title: 'Gym' })];
  await saveDone(milk, '2026-12-25', true);
  const before = await listTasks();
  await addTask({ ...base, title: 'Vừa thêm' });
  const later = Date.now() * 1000 + 5_000_000;
  await applyTasks(before, [
    { ...before.find((t) => t.id === milk)!, time: '10:00', doneDays: ['2026-12-26'] },
    { ...base, id: later, title: 'Máy kia', doneDays: ['2026-12-25'] },
  ]);
  const now = await listTasks();
  expect(now.map((t) => [t.title, t.time, t.doneDays]).sort()).toEqual([
    ['Máy kia', '09:00', ['2026-12-25']], ['Sữa', '10:00', ['2026-12-26']], ['Vừa thêm', '09:00', []],
  ]);
  expect(now.map((t) => t.id)).toEqual(expect.arrayContaining([milk, later]));
  expect(now.some((t) => t.id === gym)).toBe(false);
});
