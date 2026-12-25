import { openDb } from '../db';
import { listTasks } from './store';

jest.mock('../db', () => jest.requireActual('./testing/fake-db'));

test('tạo bảng lỗi một lần thì lần sau thử lại được', async () => {
  const conn = await openDb();
  jest.spyOn(conn, 'execAsync').mockRejectedValueOnce(new Error('ổ đĩa bận'));
  await expect(listTasks()).rejects.toThrow('ổ đĩa bận');
  await expect(listTasks()).resolves.toEqual([]);
});
