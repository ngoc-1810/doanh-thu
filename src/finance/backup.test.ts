import { addTask, listTasks } from '../schedule/store';
import { applyBackup, parseBackup, type Backup } from './backup';
import { EMPTY_DATA, type FinanceData } from './model';

jest.mock('../db', () => jest.requireActual('../schedule/testing/fake-db'));
jest.mock('../schedule/sync', () => ({ syncReminders: jest.fn(async () => true) }));

const task = { title: 'Uống sữa', day: '2026-12-25', time: '09:00', repeat: 'daily' as const, note: 'Ấm', early: 60 };
const place = { type: 'eat' as const, name: 'Lẩu', place: '', date: '2027-01-02', time: '19:00', cost: 0 };

test('tải xuống thay cả thu chi và lịch, chỗ trong chuyến đi trỏ đúng việc, việc không còn thì bỏ', async () => {
  await addTask(task);
  const saved: Backup = {
    finance: {
      ...EMPTY_DATA,
      events: [{ id: 'dl', name: 'Đà Lạt', plan: [{ ...place, id: 'a', taskId: 8 }, { ...place, id: 'b', taskId: 99 }, { ...place, id: 'c' }] }],
    },
    tasks: [{ ...task, id: 7, doneDays: [] }, { ...task, id: 8, title: 'Lẩu', doneDays: ['2027-01-02'] }],
  };
  let data: FinanceData = EMPTY_DATA;
  const result = await applyBackup(parseBackup(JSON.stringify(saved)), (change) => { data = change(); });
  const tasks = await listTasks();
  const hotpot = tasks.find((t) => t.title === 'Lẩu')!;
  expect(tasks).toHaveLength(2);
  expect(hotpot).toMatchObject({ doneDays: ['2027-01-02'], note: 'Ấm', early: 60 });
  expect(result).toBe(data);
  expect(data.events![0].plan!.map((x) => x.taskId)).toEqual([hotpot.id, undefined, undefined]);
});

test.each(['', '{}', JSON.stringify({ finance: { version: 9 }, tasks: [] }), JSON.stringify({ finance: EMPTY_DATA, tasks: [{ ...task, time: '99', doneDays: [] }] })])(
  'bản hỏng thì báo lỗi, không trả về dữ liệu: %s', (text) => expect(() => parseBackup(text)).toThrow('bị hỏng'));
