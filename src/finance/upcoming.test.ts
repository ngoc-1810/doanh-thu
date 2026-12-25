import { addDebt, addRecurring, debtsByPerson, EMPTY_DATA, removeEntry } from './model';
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
