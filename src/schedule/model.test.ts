import { addDays, clashes, countdowns, findTasks, monthGrid, nextOccurrence, occurrencesOn, overdue, repeatName, setDone, stepDone, stepsOf, stepsText, upcoming, validateTask, type Repeat, type Task } from './model';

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

test('việc hằng tuần theo thứ: đúng ngày, chỉ nhắc lần gần nhất, bắt buộc chọn thứ', () => {
  const gym: Task = { ...daily, repeat: 'weekly:1,4', day: '2026-12-22', time: '18:00' }; // bắt đầu thứ ba
  const days = Array.from({ length: 14 }, (_, i) => addDays('2026-12-20', i));
  expect(days.filter((d) => occurrencesOn([gym], d).length)).toEqual(['2026-12-24', '2026-12-28', '2026-12-31']);
  expect(overdue([gym], at(23, 9))).toEqual([]);
  expect(keys(overdue([gym], at(28, 17)))).toEqual(['2 2026-12-24']);
  expect(keys(overdue([gym], at(28, 18)))).toEqual(['2 2026-12-28']);
  expect(overdue([setDone(gym, '2026-12-28', true)], at(29, 9))).toEqual([]);
  expect(validateTask(gym)).toBeNull();
  expect(validateTask({ ...gym, repeat: 'weekly:' })).toMatch('thứ');
  expect([repeatName('weekly:0,3,1'), repeatName('monthly'), repeatName('none')]).toEqual(['T2, T4, CN', 'Hằng tháng', '']);
});

test('việc hằng năm và việc theo âm lịch', () => {
  const on = (repeat: Task['repeat'], day: string, days: string[]) =>
    days.map((d) => occurrencesOn([{ ...daily, repeat, day }], d).length);
  expect(on('yearly', '2024-02-29', ['2025-02-28', '2028-02-28', '2028-02-29', '2027-03-28', '2023-02-28'])).toEqual([1, 0, 1, 0, 0]);
  // Giỗ 17/11 âm: 25/12/2026 rồi 14/12/2027.
  expect(on('lunar-yearly', '2026-12-25', ['2027-12-14', '2027-12-25', '2027-01-24'])).toEqual([1, 0, 0]);
  expect(nextOccurrence({ ...daily, repeat: 'lunar-yearly', day: '2026-12-25' }, new Date(2026, 11, 26))?.day).toBe('2027-12-14');
  // Rằm hằng tháng, kể cả tháng nhuận; hằng năm thì bỏ tháng nhuận.
  expect(on('lunar-monthly', '2025-01-14', ['2025-07-09', '2025-08-08', '2025-08-09'])).toEqual([1, 1, 0]);
  expect(on('lunar-yearly', '2024-07-20', ['2025-07-09', '2025-08-08'])).toEqual([1, 0]);
  // Ngày 30 âm, tháng thiếu thì làm ngày 29: giao thừa 2027 là 29/12 âm.
  expect(on('lunar-yearly', '2024-02-09', ['2027-02-05', '2027-02-04'])).toEqual([1, 0]);
  expect(nextOccurrence({ ...daily, repeat: 'yearly', day: '2028-05-01' }, new Date(2026, 11, 26))?.day).toBe('2028-05-01');
  expect(validateTask({ ...daily, repeat: 'lunar-yearly' })).toBeNull();
  expect(repeatName('lunar-monthly')).toBe('Hằng tháng, âm lịch');
});

test('việc hằng tháng ngày 31 làm vào ngày cuối của tháng ngắn', () => {
  const rent: Task = { ...daily, repeat: 'monthly', day: '2026-12-31' };
  expect(['2027-01-31', '2027-02-28', '2027-03-28'].map((d) => occurrencesOn([rent], d).length)).toEqual([1, 1, 0]);
  expect(nextOccurrence(rent, new Date(2027, 0, 31, 8))?.day).toBe('2027-02-28');
  expect(keys(overdue([rent], new Date(2027, 1, 27)))).toEqual(['2 2027-01-31']);
});

test('lặp đến ngày: vẫn làm ngày cuối, sau đó thôi; lần cuối chưa tích thì vẫn nhắc', () => {
  const lesson: Task = { id: 1, title: 'Học', day: '2026-12-07', time: '07:30', repeat: 'weekly:1', until: '2026-12-21', doneDays: [] };
  expect(['2026-12-14', '2026-12-21', '2026-12-28'].map((d) => occurrencesOn([lesson], d).length)).toEqual([1, 1, 0]);
  expect(nextOccurrence(lesson, new Date(2026, 11, 21, 8))).toBeUndefined();
  expect(overdue([lesson], new Date(2026, 11, 23)).map((o) => o.day)).toEqual(['2026-12-21']);
  expect(validateTask({ ...lesson, until: '2026-12-06' })).toBe('Ngày kết thúc phải từ ngày bắt đầu trở đi.');
  expect(validateTask({ ...lesson, until: '2026-02-31' })).toBe('Ngày kết thúc phải từ ngày bắt đầu trở đi.');
  expect(validateTask({ ...lesson, until: '' })).toBeNull();
});

test('tìm việc không dấu, theo ghi chú và theo nhóm', () => {
  const base = { day: '2026-12-07', time: '07:30', repeat: 'none' as const, doneDays: [] };
  const tasks: Task[] = [
    { ...base, id: 1, title: 'Đồ án cuối kỳ', kind: 'hoc' }, { ...base, id: 2, title: 'Họp', note: 'phòng đồ hoạ', kind: 'lam' }, { ...base, id: 3, title: 'Giặt đồ' },
  ];
  const ids = (query: string, kind = '') => findTasks(tasks, query, kind).map((t) => t.id);
  expect([ids(''), ids('do'), ids('do an'), ids('phong'), ids('do', 'lam'), ids('', 'hoc'), ids('xyz')]).toEqual([[1, 2, 3], [1, 2, 3], [1], [2], [2], [1], []]);
});

test('nghỉ một buổi: buổi khác vẫn có, và không quay lại nhắc buổi trước', () => {
  const lesson: Task = { id: 1, title: 'Học', day: '2026-12-07', time: '07:30', repeat: 'weekly:1', skips: '2026-12-21', doneDays: [] };
  expect(['2026-12-14', '2026-12-21', '2026-12-28'].map((d) => occurrencesOn([lesson], d).length)).toEqual([1, 0, 1]);
  expect(nextOccurrence(lesson, new Date(2026, 11, 20))?.day).toBe('2026-12-28');
  expect(overdue([lesson], new Date(2026, 11, 20)).map((o) => o.day)).toEqual(['2026-12-14']);
  expect(overdue([lesson], new Date(2026, 11, 22))).toEqual([]);
  expect(occurrencesOn([{ ...lesson, repeat: 'none', skips: '2026-12-07' }], '2026-12-07')).toHaveLength(1);
});

test('trùng giờ: chung khoảng giờ mới tính, nối đuôi nhau thì không, việc đã xong thì thôi', () => {
  const at = (id: number, time: string, end?: string, doneDays: string[] = []): Task => ({ id, title: 'a', day: '2026-12-07', time, end, repeat: 'none', doneDays });
  const check = (...tasks: Task[]) => { const list = occurrencesOn(tasks, '2026-12-07'); return list.map((o) => clashes(o, list)); };
  expect(check(at(1, '07:30', '09:30'), at(2, '09:00', '10:00'))).toEqual([true, true]);
  expect(check(at(1, '07:30', '09:30'), at(2, '09:30', '10:00'))).toEqual([false, false]);
  expect(check(at(1, '07:30', '09:30'), at(2, '08:00'))).toEqual([false, false]);
  expect(check(at(1, '07:30', '09:30'), at(2, '08:00', '09:00', ['2026-12-07']))).toEqual([false, false]);
  expect(validateTask(at(1, '09:30', '09:30'))).toBe('Giờ xong phải sau giờ bắt đầu.');
  expect(validateTask(at(1, '07:30', ''))).toBeNull();
});

test('bước nhỏ: việc lặp tích riêng từng buổi, việc một lần thì giữ dấu tích khi đổi ngày', () => {
  const steps = stepsOf(stepsText([{ name: ' Tìm\ttài liệu ', done: '2026-12-21' }, { name: 'Làm slide', done: '' }]));
  expect(steps).toEqual([{ name: 'Tìm tài liệu', done: '2026-12-21' }, { name: 'Làm slide', done: '' }]);
  const done = (repeat: Repeat, day: string) => steps.map((s) => stepDone({ repeat }, s, day));
  expect(done('weekly:1', '2026-12-21')).toEqual([true, false]);
  expect(done('weekly:1', '2026-12-28')).toEqual([false, false]);
  expect(done('none', '2026-12-30')).toEqual([true, false]);
  expect(stepsOf(undefined)).toEqual([]);
});

test('đếm ngược: gần nhất trước, hôm nay hiện tới hết ngày, đã tích hoặc đã qua thì thôi', () => {
  const pin = (id: number, change: Partial<Task>): Task => ({ ...once, id, pin: 1, ...change });
  const list = (tasks: Task[]) => countdowns(tasks, at(26, 20)).map((x) => [x.task.id, x.left]);
  expect(list([
    pin(1, { day: '2027-01-10' }), pin(2, { day: '2026-12-26' }), pin(3, { day: '2026-12-25' }),
    pin(4, { day: '2026-12-28', doneDays: ['2026-12-28'] }), pin(5, { day: '2020-12-27', repeat: 'yearly' }), { ...once, day: '2026-12-30' },
  ])).toEqual([[2, 0], [5, 1], [1, 15]]);
});

test('giỗ âm lịch thêm trong tháng nhuận: có ngay hôm đó, các năm sau theo tháng chính', () => {
  const t: Task = { ...daily, day: '2025-07-25', repeat: 'lunar-yearly' }; // 1/6 nhuận
  expect(occurrencesOn([t], '2025-07-25')).toHaveLength(1);
  expect(occurrencesOn([t], '2026-07-14')).toHaveLength(1);
});
