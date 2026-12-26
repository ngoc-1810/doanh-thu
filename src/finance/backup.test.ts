import { parseBackup } from './backup';
import { EMPTY_DATA } from './model';

const task = { title: 'Uống sữa', day: '2026-12-25', time: '09:00', repeat: 'daily' as const, note: 'Ấm', early: 60 };
test.each(['', '{}', JSON.stringify({ finance: { version: 9 }, tasks: [] }), JSON.stringify({ finance: EMPTY_DATA, tasks: [{ ...task, time: '99', doneDays: [] }] })])(
  'bản hỏng thì báo lỗi, không trả về dữ liệu: %s', (text) => expect(() => parseBackup(text)).toThrow('bị hỏng'));
