import { planReminders } from '../summary/reminders';
import { addDebt, addRecurring, applyRecurring, debtsByPerson, editRecurring, EMPTY_DATA, nextBill, parseSaved, removeEntry } from './model';
import { upcoming } from './upcoming';

test('sắp tới: khoản lặp lại và nợ trong 7 ngày, kể cả quá hẹn; xa hơn thì chưa hiện', () => {
  let data = addRecurring(
    EMPTY_DATA,
    { kind: 'expense', amount: 2_500_000, wallet: 'cash', categoryId: 'tien-nha', note: '', date: '2026-12-01' },
    'month',
    '2026-12-01',
  );
  const debt = { person: 'Nam', amount: 500_000, wallet: 'cash', note: '', date: '2026-12-01' };
  data = addDebt(data, { ...debt, type: 'lend', due: '2026-12-20' });
  data = addDebt(data, { ...debt, type: 'borrow', person: 'Lan', due: '2027-01-10' });

  expect(upcoming(data, '2026-12-24').map((x) => x.title)).toEqual(['Nam trả nợ']);
  expect(upcoming(data, '2026-12-25')).toMatchObject([
    { title: 'Nam trả nợ', date: '2026-12-20', income: true },
    { title: 'Tiền nhà', date: '2027-01-01', amount: 2_500_000, income: false },
  ]);
  expect(upcoming(EMPTY_DATA, '2026-12-25')).toEqual([]);
});

test('ngày hẹn trả: trả hết rồi vay lại thì bỏ ngày hẹn cũ, sửa khoản cũ không làm đổi ngày hẹn', () => {
  const debt = { person: 'Nam', amount: 500_000, wallet: 'cash', note: '' };
  let data = addDebt(EMPTY_DATA, { ...debt, type: 'lend', date: '2026-12-01', due: '2026-12-20' }, 'a');
  data = addDebt(data, { ...debt, type: 'collect', date: '2026-12-10' }, 'b');
  data = addDebt(data, { ...debt, type: 'lend', date: '2026-12-15' }, 'c');
  expect(debtsByPerson(data)).toEqual([{ person: 'Nam', owed: 500_000 }]);

  data = addDebt(data, { ...debt, type: 'lend', date: '2026-12-16', due: '2026-12-30' }, 'd');
  const edited = addDebt(removeEntry(data, 'a'), { ...debt, type: 'lend', date: '2026-12-01', due: '2026-12-21' }, 'a');
  expect(debtsByPerson(edited)).toEqual([{ person: 'Nam', owed: 1_000_000, due: '2026-12-30' }]);
});

test('hoá đơn: tới hạn không tự ghi mà nhắc, trả rồi thì chờ kỳ sau', () => {
  const input = { kind: 'expense' as const, amount: 320_000, wallet: 'cash', categoryId: 'dien-nuoc', note: 'Điện', date: '2026-10-31' };
  const data = addRecurring(EMPTY_DATA, input, 'month', '2026-12-26', true);
  expect(parseSaved(JSON.stringify(data))).toEqual(data);
  expect(applyRecurring(data, '2027-05-01')).toBe(data);
  expect(data.transactions).toHaveLength(1);
  expect(upcoming(data, '2026-12-26')).toMatchObject([{ date: '2026-11-30', page: 'recurring' }]); // còn nợ kỳ cũ
  const [bill] = data.recurring!;
  const edited = editRecurring(data, bill.id, { ...bill, amount: 350_000 }, '2026-12-26'); // quá hạn vẫn sửa được
  expect(edited.recurring).toEqual([{ ...bill, amount: 350_000 }]);

  const paid = nextBill(data, bill.id);
  expect(paid.recurring![0].next).toBe('2026-12-31');
  expect(planReminders(paid, new Date(2026, 11, 26, 10)).filter((r) => r.id.includes('bill'))).toMatchObject([
    { title: 'Hôm nay tới hạn Điện', body: 'Lần trước 320.000 đ.', url: '/tai-khoan?mo=recurring', at: new Date(2026, 11, 31, 9) },
  ]);
});

test('nhắc trước tối đa 15 hoá đơn gần nhất', () => {
  let data = EMPTY_DATA;
  for (let i = 1; i <= 17; i++) {
    const input = { kind: 'expense' as const, amount: 1_000, wallet: 'cash', categoryId: 'dien-nuoc', note: `Số ${i}`, date: `2026-12-${String(i).padStart(2, '0')}` };
    data = addRecurring(data, input, 'month', '2026-12-26', true);
  }
  const plan = planReminders(data, new Date(2026, 11, 26, 10)).filter((r) => r.id.includes('bill'));
  expect(plan.map((r) => r.title.split('Số ')[1])).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15']);
});
