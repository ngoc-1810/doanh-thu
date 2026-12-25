import { addDays, occurrencesOn, overdue, setDone, upcoming, validateTask, type Task } from './model';

const once: Task = { id: 'a', title: 'Nộp báo cáo', day: '2026-12-25', time: '09:00', repeat: 'none', doneDays: [] };
const daily: Task = { id: 'b', title: 'Uống sữa', day: '2026-12-24', time: '07:00', repeat: 'daily', doneDays: [] };
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);
const keys = (list: { task: Task; day: string }[]) => list.map((o) => `${o.task.id} ${o.day}`);

test('cộng ngày qua tháng, qua năm và năm nhuận', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
});

test('báo lỗi khi tên, ngày hoặc giờ sai', () => {
  expect(validateTask(once)).toBeNull();
  expect(validateTask({ ...once, title: '  ' })).toMatch('tên');
  expect(validateTask({ ...once, day: '2026-02-30' })).toMatch('Ngày');
  expect(validateTask({ ...once, time: '24:00' })).toMatch('Giờ');
});

test('việc trong ngày: xếp theo giờ, việc lặp có từ ngày bắt đầu', () => {
  expect(keys(occurrencesOn([once, daily], '2026-12-25'))).toEqual(['b 2026-12-25', 'a 2026-12-25']);
  expect(keys(occurrencesOn([once, daily], '2026-12-26'))).toEqual(['b 2026-12-26']);
  expect(occurrencesOn([once, daily], '2026-12-23')).toEqual([]);
});

test('tích việc lặp chỉ tính cho đúng ngày đó, và bỏ tích được', () => {
  const done = setDone(setDone(daily, '2026-12-25', true), '2026-12-25', true);
  expect(done.doneDays).toEqual(['2026-12-25']);
  expect(occurrencesOn([done], '2026-12-25')[0].done).toBe(true);
  expect(occurrencesOn([done], '2026-12-26')[0].done).toBe(false);
  expect(setDone(done, '2026-12-25', false).doneDays).toEqual([]);
});

test('việc một lần quá giờ vẫn cần nhắc qua ngày sau, đến khi tích', () => {
  expect(overdue([once], at(25, 8, 59))).toEqual([]);
  expect(keys(overdue([once], at(25, 9)))).toEqual(['a 2026-12-25']);
  expect(keys(overdue([once], at(28, 12)))).toEqual(['a 2026-12-25']);
  expect(overdue([setDone(once, '2026-12-25', true)], at(28, 12))).toEqual([]);
});

test('việc hằng ngày chỉ nhắc lần gần nhất', () => {
  expect(keys(overdue([daily], at(28, 6)))).toEqual(['b 2026-12-27']);
  expect(keys(overdue([daily], at(28, 7)))).toEqual(['b 2026-12-28']);
  expect(overdue([daily], at(24, 6))).toEqual([]); // chưa đến lần đầu tiên
});

test('lần sắp tới bỏ qua giờ đã qua và lần đã tích', () => {
  expect(keys(upcoming([once, daily], at(25, 8), 2))).toEqual(['a 2026-12-25', 'b 2026-12-26']);
  expect(keys(upcoming([setDone(daily, '2026-12-26', true)], at(25, 8), 3))).toEqual(['b 2026-12-27']);
});
