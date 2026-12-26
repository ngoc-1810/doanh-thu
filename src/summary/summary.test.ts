import { EMPTY_DATA, parseSaved, type Transaction } from '../finance/model';
import { periodBefore, periodOf, sameDayBefore } from './period';
import { planReminders } from './reminders';
import { averageBefore, recentMonths, spendingBars, summarize, summaryText } from './summary';

const tx = (date: string, kind: Transaction['kind'], amount: number, categoryId = 'khac') =>
  ({
    id: `${date}-${kind}-${amount}`,
    kind,
    amount,
    wallet: 'cash',
    categoryId: kind === 'income' ? null : categoryId,
    note: '',
    date,
  }) satisfies Transaction;

test('tuần: chỉ tính từ thứ Hai đến hết Chủ nhật, so với tuần trước', () => {
  const s = summarize(
    [
      tx('2026-12-13', 'expense', 1), // Chủ nhật của hai tuần trước
      tx('2026-12-14', 'expense', 50_000, 'sua'),
      tx('2026-12-20', 'expense', 70_000, 'the-thao'),
      tx('2026-12-21', 'income', 500_000),
      tx('2026-12-21', 'expense', 30_000, 'sua'),
      tx('2026-12-27', 'expense', 45_000, 'sua'),
      tx('2026-12-27', 'expense', 100_000, 'an-uong'),
      tx('2026-12-28', 'expense', 1), // thứ Hai tuần sau
    ],
    periodOf('week', new Date(2026, 11, 25)),
  );
  expect(s).toMatchObject({ income: 500_000, expense: 175_000, net: 325_000 });
  expect(s.previous).toMatchObject({ income: 0, expense: 120_000, net: -120_000 });
  expect(s.categories).toEqual([
    { categoryId: 'an-uong', amount: 100_000, previous: 0 },
    { categoryId: 'sua', amount: 75_000, previous: 50_000 },
    { categoryId: 'the-thao', amount: 0, previous: 70_000 },
  ]);
  expect(s.sources).toEqual([{ categoryId: null, amount: 500_000, previous: 0 }]);
});

test('tháng: ngày đầu và ngày cuối tháng đều được tính', () => {
  const s = summarize(
    [
      tx('2027-01-31', 'expense', 10_000),
      tx('2027-02-01', 'expense', 20_000),
      tx('2027-02-28', 'expense', 30_000),
      tx('2027-03-01', 'expense', 1),
    ],
    periodOf('month', new Date(2027, 1, 14)),
  );
  expect(s.expense).toBe(50_000);
  expect(s.previous.expense).toBe(10_000);
});

test('chưa có giao dịch thì mọi số bằng 0', () => {
  expect(summarize([], periodOf('week', new Date(2026, 11, 25)))).toMatchObject({
    income: 0,
    expense: 0,
    net: 0,
    categories: [],
  });
});

describe('thông báo tổng kết', () => {
  test('đặt lúc 20 giờ Chủ nhật và 20 giờ ngày cuối tháng, kèm số của đúng kỳ', () => {
    const plan = planReminders(
      { ...EMPTY_DATA, transactions: [tx('2026-12-01', 'income', 2_000_000), tx('2026-12-25', 'expense', 150_000)] },
      new Date(2026, 11, 25, 9),
    );
    expect(plan.map((r) => [r.id, r.at])).toEqual([
      ['summary-week-2026-12-21', new Date(2026, 11, 27, 20)],
      ['summary-week-2026-12-28', new Date(2027, 0, 3, 20)],
      ['summary-week-2027-01-04', new Date(2027, 0, 10, 20)],
      ['summary-week-2027-01-11', new Date(2027, 0, 17, 20)],
      ['summary-month-2026-12-01', new Date(2026, 11, 31, 20)],
      ['summary-month-2027-01-01', new Date(2027, 0, 31, 20)],
      ['summary-month-2027-02-01', new Date(2027, 1, 28, 20)],
    ]);
    expect(plan[0].body).toBe('Thu 0 đ, chi 150.000 đ, chênh lệch -150.000 đ.');
    expect(plan[4].body).toBe('Thu 2.000.000 đ, chi 150.000 đ, chênh lệch 1.850.000 đ.');
    expect(plan[1].body).toBe('Chưa ghi khoản thu chi nào.');
  });
  test('đổi giờ, tắt từng loại thông báo; giờ hỏng thì từ chối', () => {
    const data = parseSaved(JSON.stringify({ ...EMPTY_DATA, notify: { week: '18:30', month: 'off' } }));
    const plan = planReminders(data, new Date(2026, 11, 27, 18));
    expect(plan.filter((r) => r.id.includes('month'))).toEqual([]);
    expect(plan[0].at).toEqual(new Date(2026, 11, 27, 18, 30));
    expect(planReminders(data, new Date(2026, 11, 27, 18, 30))[0].at).toEqual(new Date(2027, 0, 3, 18, 30));
    expect(() => parseSaved(JSON.stringify({ ...EMPTY_DATA, notify: { due: '25:00' } }))).toThrow();
  });

  test('đúng 20 giờ ngày cuối kỳ thì không đặt lại thông báo của kỳ đó', () => {
    const ids = planReminders(EMPTY_DATA, new Date(2026, 11, 31, 20)).map((r) => r.id);
    expect(ids).not.toContain('summary-month-2026-12-01');
    expect(ids).toContain('summary-week-2026-12-28');
  });
});

test('biểu đồ: tuần 7 cột, tháng đủ số ngày, quý 3 cột, năm 12 cột, chi và thu tách riêng', () => {
  const list = [tx('2026-02-28', 'expense', 5), tx('2026-02-28', 'income', 9), tx('2026-03-01', 'expense', 7)];
  const bars = (kind: 'week' | 'month' | 'quarter' | 'year') => spendingBars(list, periodOf(kind, new Date(2026, 1, 28)));
  expect(bars('week').map((b) => b.amount)).toEqual([0, 0, 0, 0, 0, 5, 7]);
  expect(bars('month')).toHaveLength(28);
  expect(bars('month').at(-1)).toEqual({ from: '2026-02-28', amount: 5, income: 9 });
  expect(bars('quarter')).toEqual([
    { from: '2026-01-01', amount: 0, income: 0 },
    { from: '2026-02-01', amount: 5, income: 9 },
    { from: '2026-03-01', amount: 7, income: 0 },
  ]);
  expect(bars('year').map((b) => b.amount)).toEqual([0, 5, 7, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
});

test('kỳ đang diễn ra chỉ so với kỳ trước tới cùng lúc; hết kỳ thì so cả kỳ', () => {
  const list = [
    tx('2027-01-10', 'expense', 100), tx('2027-01-31', 'expense', 900, 'tien-nha'), tx('2027-02-10', 'expense', 300),
  ];
  const february = periodOf('month', new Date(2027, 1, 1));
  const before = (today?: string) => summarize(list, february, today).previous.expense;
  expect(before('2027-02-10')).toBe(100);
  expect(before('2027-02-09')).toBe(0);
  expect(before('2027-02-28')).toBe(1000); // ngày cuối tháng
  expect(before('2027-03-05')).toBe(1000); // xem lại tháng cũ
  expect(before()).toBe(1000);
  expect(summarize(list, february, '2027-02-10').categories).toEqual([{ categoryId: 'khac', amount: 300, previous: 100 }]);

  expect(sameDayBefore('month', new Date(2027, 2, 30))).toBe('2027-02-28');
  expect(sameDayBefore('week', new Date(2027, 0, 2))).toBe('2026-12-26');
  expect(sameDayBefore('quarter', new Date(2027, 1, 15))).toBe('2026-11-15');
  expect(sameDayBefore('year', new Date(2028, 1, 29))).toBe('2027-02-28');
});

test('khoản không tính vào báo cáo: tổng thu chi, khoản nhỏ và biểu đồ đều bỏ qua', () => {
  const list = [tx('2026-12-22', 'expense', 30_000), { ...tx('2026-12-22', 'expense', 900_000), unreported: true }];
  const week = periodOf('week', new Date(2026, 11, 23));
  expect(summarize(list, week)).toMatchObject({ expense: 30_000, categories: [{ amount: 30_000 }] });
  expect(spendingBars(list, week)[1].amount).toBe(30_000);
});

test('khoảng tự chọn: so với số ngày bằng vậy ngay trước đó; dài hơn 31 ngày thì chia theo tháng, cắt đúng hai đầu', () => {
  const short = { kind: 'range', from: '2026-12-11', to: '2026-12-20' } as const;
  const list = [
    tx('2026-11-30', 'expense', 1), tx('2026-12-01', 'expense', 10), tx('2026-12-10', 'expense', 20),
    tx('2026-12-11', 'expense', 300), tx('2026-12-20', 'expense', 400), tx('2026-12-21', 'expense', 5_000),
  ];
  expect(summarize(list, short, '2026-12-15')).toMatchObject({
    expense: 700, previous: { expense: 30, period: { from: '2026-12-01', to: '2026-12-10' } },
  });
  expect(spendingBars(list, short)).toHaveLength(10);
  const long = { kind: 'range', from: '2026-11-30', to: '2027-01-02' } as const;
  expect(spendingBars(list, long).map((b) => [b.from, b.amount])).toEqual([['2026-11-30', 1], ['2026-12-01', 5_730], ['2027-01-01', 0]]);
});

test('tháng bắt đầu ngày 5: kỳ, kỳ trước và các cột của năm đều cắt đúng ngày; tuần bắt đầu chủ nhật', () => {
  const starts = { monthStart: 5, weekStart: 0 };
  const at = (day: string) => new Date(`${day}T00:00:00`);
  expect(periodOf('month', at('2027-01-04'), 0, starts)).toEqual({ kind: 'month', from: '2026-12-05', to: '2027-01-04' });
  expect(periodOf('month', at('2026-12-05'), 1, starts)).toEqual({ kind: 'month', from: '2027-01-05', to: '2027-02-04' });
  expect(periodOf('quarter', at('2027-01-04'), 0, starts)).toEqual({ kind: 'quarter', from: '2026-10-05', to: '2027-01-04' });
  expect(periodOf('year', at('2027-01-04'), 0, starts)).toEqual({ kind: 'year', from: '2026-01-05', to: '2027-01-04' });
  expect(periodOf('week', at('2026-12-26'), 0, starts)).toEqual({ kind: 'week', from: '2026-12-20', to: '2026-12-26' });

  const list = [tx('2026-12-04', 'expense', 1), tx('2026-12-05', 'expense', 10), tx('2027-01-04', 'expense', 100)];
  const month = periodOf('month', at('2026-12-26'), 0, starts);
  expect(summarize(list, month)).toMatchObject({ expense: 110, previous: { expense: 1, period: { from: '2026-11-05', to: '2026-12-04' } } });
  expect(summarize([], periodOf('week', at('2026-12-26'), 0, starts)).previous.period).toEqual({ kind: 'week', from: '2026-12-13', to: '2026-12-19' });
  const bars = spendingBars(list, periodOf('year', at('2026-12-26'), 0, starts));
  expect(bars.map((b) => b.amount)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 110]);
});

test('trung bình các tháng trước chỉ chia cho số tháng đã ghi, nhiều nhất 3', () => {
  const december = { kind: 'month', from: '2026-12-01', to: '2026-12-31' } as const;
  const list = [tx('2026-12-02', 'expense', 999)];
  expect(averageBefore(list, december)).toBeNull();
  list.push(tx('2026-11-30', 'expense', 300), tx('2026-10-15', 'expense', 100));
  expect(averageBefore(list, december)).toBe(200);
  list.push(tx('2026-09-01', 'expense', 200), tx('2026-08-31', 'expense', 9_000));
  expect(averageBefore(list, december)).toBe(200);
});

test('năm bắt đầu từ tháng đã chọn, năm trước cũng vậy, quý không đổi', () => {
  const starts = { yearStart: 9 };
  const year = periodOf('year', new Date(2026, 7, 31), 0, starts);
  expect([year.from, year.to]).toEqual(['2025-09-01', '2026-08-31']);
  expect(periodOf('year', new Date(2026, 8, 1), 0, starts).from).toBe('2026-09-01');
  expect(periodOf('year', new Date(2026, 8, 1), 0, { yearStart: 9, monthStart: 5 }).from).toBe('2025-09-05');
  expect(periodBefore(year)).toMatchObject({ from: '2024-09-01', to: '2025-08-31' });
  expect(periodOf('quarter', new Date(2026, 7, 31), 0, starts).from).toBe('2026-07-01');
  expect(spendingBars([], year).map((b) => b.from)).toHaveLength(12);
});

test('các tháng gần đây: tối đa 6 tháng, theo ngày bắt đầu tháng, bỏ tháng đầu chưa ghi gì', () => {
  const list = [
    tx('2026-01-10', 'expense', 1), // quá 6 tháng
    tx('2026-10-05', 'expense', 40_000),
    tx('2026-12-04', 'expense', 70_000), // tháng bắt đầu ngày 5 nên vẫn là tháng 11
    tx('2026-12-05', 'income', 90_000),
  ];
  const month = periodOf('month', new Date(2026, 11, 25), 0, { monthStart: 5 });
  expect(recentMonths(list, month)).toEqual([
    { from: '2026-10-05', amount: 40_000, income: 0 },
    { from: '2026-11-05', amount: 70_000, income: 0 },
    { from: '2026-12-05', amount: 0, income: 90_000 },
  ]);
  expect(recentMonths([], month)).toEqual([]);
});

test('bản chữ để gửi: có tổng, từng mục kèm phần trăm, bỏ mục chỉ có ở kỳ trước', () => {
  const summary = summarize(
    [tx('2026-11-05', 'expense', 9, 'the-thao'), tx('2026-12-05', 'expense', 75_000, 'an-uong'), tx('2026-12-06', 'expense', 25_000, 'sua'), tx('2026-12-07', 'income', 500_000)],
    periodOf('month', new Date(2026, 11, 25)),
  );
  expect(summaryText('Tháng 12/2026', summary, EMPTY_DATA.categories)).toBe(
    [
      'Tổng kết: Tháng 12/2026', 'Thu: 500.000 đ', 'Chi: 100.000 đ', 'Chênh lệch: 400.000 đ',
      '', 'Chi theo khoản nhỏ', '- Ăn uống: 75.000 đ (75%)', '- Sữa: 25.000 đ (25%)',
      '', 'Thu theo mục', '- Chưa chọn mục: 500.000 đ (100%)',
    ].join('\n'),
  );
});
