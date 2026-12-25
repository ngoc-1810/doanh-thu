import { addDays, monthGrid, occurrencesOn, overdue, setDone, upcoming, validateTask, type Task } from './model';

const once: Task = { id: 1, title: 'Nộp báo cáo', day: '2026-12-25', time: '09:00', repeat: 'none', doneDays: [] };
const daily: Task = { id: 2, title: 'Uống sữa', day: '2026-12-24', time: '07:00', repeat: 'daily', doneDays: [] };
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
  expect(keys(occurrencesOn([once, daily], '2026-12-25'))).toEqual(['2 2026-12-25', '1 2026-12-25']);
  expect(keys(occurrencesOn([once, daily], '2026-12-26'))).toEqual(['2 2026-12-26']);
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
  expect(keys(overdue([once], at(25, 9)))).toEqual(['1 2026-12-25']);
  expect(keys(overdue([once], at(28, 12)))).toEqual(['1 2026-12-25']);
  expect(overdue([setDone(once, '2026-12-25', true)], at(28, 12))).toEqual([]);
});

test('việc hằng ngày chỉ nhắc lần gần nhất', () => {
  expect(keys(overdue([daily], at(28, 6)))).toEqual(['2 2026-12-27']);
  expect(keys(overdue([daily], at(28, 7)))).toEqual(['2 2026-12-28']);
  expect(overdue([daily], at(24, 6))).toEqual([]); // chưa đến lần đầu tiên
});

test('lần sắp tới bỏ qua giờ đã qua và lần đã tích', () => {
  expect(keys(upcoming([once, daily], at(25, 8), 2))).toEqual(['1 2026-12-25', '2 2026-12-26']);
  expect(keys(upcoming([setDone(daily, '2026-12-26', true)], at(25, 8), 3))).toEqual(['2 2026-12-27']);
});

test('lưới tháng gồm trọn tuần từ thứ hai, kể cả tháng 4 tuần và tháng 6 tuần', () => {
  const ends = (day: string) => {
    const cells = monthGrid(day);
    return [cells[0], cells.at(-1), cells.length];
  };
  expect(ends('2026-12-25')).toEqual(['2026-11-30', '2027-01-03', 35]);
  expect(ends('2027-02-10')).toEqual(['2027-02-01', '2027-02-28', 28]);
  expect(ends('2026-08-31')).toEqual(['2026-07-27', '2026-09-06', 42]);
});
