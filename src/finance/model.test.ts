import { mergeCategory, addDebt, addRecurring, balanceAt, editRecurring, moveCategoryFirst, addTransaction, addTransfer, applyRecurring, debtsByPerson, describeEntry, EMPTY_DATA, entriesOf, formatVnd, parseSaved, parseVnd,
  removeCategory, removeEntry, removeEvent, removeWallet, savingPerMonth, saveCategory, saveEvent, searchEntries, setWallets, shortVnd, totalBalance, walletBalances, walletsOf,
  type EntryFilter, type FinanceData, type Transaction,
} from './model';

const start = setWallets(EMPTY_DATA, EMPTY_DATA.banks, { cash: 500_000, account: 2_000_000 });
const add = (data: FinanceData, over: Partial<Transaction> = {}) =>
  addTransaction(data, {
    kind: 'expense', amount: 50_000, wallet: 'cash', categoryId: 'sua', note: '',
    date: '2026-01-15', ...over,
  });

test('chưa có giao dịch thì số dư bằng số dư ban đầu', () => {
  expect(walletBalances(start)).toEqual({ cash: 500_000, account: 2_000_000 });
  expect(totalBalance(start)).toBe(2_500_000);
});

test('khoản chi chỉ trừ đúng ví, khoản thu chỉ cộng đúng ví', () => {
  const data = add(add(start), { kind: 'income', amount: 1_000_000, wallet: 'account' });
  expect(walletBalances(data)).toEqual({ cash: 450_000, account: 3_000_000 });
  expect(totalBalance(data)).toBe(3_450_000);
});

test('chi quá số đang có thì số dư âm', () => {
  expect(walletBalances(add(start, { amount: 600_000 })).cash).toBe(-100_000);
});

test('sửa số dư ban đầu vẫn giữ giao dịch, xoá giao dịch thì hoàn lại số dư', () => {
  const data = setWallets(add(start), EMPTY_DATA.banks, { cash: 100_000, account: 0 });
  expect(totalBalance(data)).toBe(50_000);
  expect(totalBalance(removeEntry(data, data.transactions[0].id))).toBe(100_000);
});

test('không làm thay đổi dữ liệu gốc', () => {
  const before = JSON.stringify(start);
  walletBalances(add(start));
  expect(JSON.stringify(start)).toBe(before);
});

test('khoản thu không giữ khoản nhỏ', () => {
  expect(add(start, { kind: 'income' }).transactions[0].categoryId).toBe(null);
});

test('từ chối số tiền, ngày và khoản nhỏ không hợp lệ', () => {
  for (const amount of [0, -1, 1.5, NaN, 1e13]) expect(() => add(start, { amount })).toThrow();
  for (const date of ['2026-02-30', '15/01/2026', '']) expect(() => add(start, { date })).toThrow();
  expect(() => add(start, { categoryId: 'khong-co' })).toThrow();
  expect(() => setWallets(start, EMPTY_DATA.banks, { cash: -1, account: 0 })).toThrow();
});

test('tự thêm khoản nhỏ, không cho trống hoặc trùng tên', () => {
  const data = saveCategory(start, { id: 'a', name: '  Cà phê ' });
  expect(data.categories.at(-1)).toEqual({ id: 'a', name: 'Cà phê' });
  expect(() => saveCategory(data, { id: 'b', name: 'cà phê' })).toThrow();
  expect(() => saveCategory(data, { id: 'b', name: '  ' })).toThrow();
});

test('sửa khoản nhỏ giữ nguyên vị trí và các khoản đã ghi', () => {
  const sua = { id: 'sua', name: 'Sữa tươi', icon: 'coffee', color: '#6A4BB0' };
  const data = saveCategory(add(start), sua);
  expect(data.categories).toEqual([sua, ...start.categories.slice(1)]);
  expect(data.transactions[0].categoryId).toBe('sua');
  expect(parseSaved(JSON.stringify(data))).toEqual(data);
});

test('đọc và hiện tiền VND', () => {
  expect(formatVnd(1_500_000)).toBe('1.500.000 đ');
  expect(formatVnd(-50_000)).toBe('-50.000 đ');
  expect(formatVnd(0)).toBe('0 đ');
  expect(parseVnd('1.500.000 đ')).toBe(1_500_000);
  expect(parseVnd('')).toBe(0);
});

test('lưu rồi đọc lại giữ nguyên, dữ liệu hỏng thì báo lỗi', () => {
  const data = add(start);
  expect(parseSaved(JSON.stringify(data))).toEqual(data);
  expect(parseSaved(null)).toEqual(EMPTY_DATA);
  for (const bad of ['{', 'null', '{"version":3}']) expect(() => parseSaved(bad)).toThrow();
});

const twoBanks = setWallets(
  start,
  [{ id: 'account', name: 'Vietcombank' }, { id: 'mb', name: 'MB Bank' }],
  { ...start.openingBalances, mb: 300_000 },
);
const transfer = { from: 'account', to: 'cash', amount: 100_000, note: '', date: '2026-01-16' };

test('nhiều ngân hàng: mỗi ví có số dư riêng, tổng gồm tất cả', () => {
  const data = add(twoBanks, { wallet: 'mb' });
  expect(walletBalances(data)).toEqual({ cash: 500_000, account: 2_000_000, mb: 250_000 });
  expect(totalBalance(data)).toBe(2_750_000);
});

test('chuyển tiền đổi số dư hai ví, không đổi tổng và không thành thu chi', () => {
  const data = addTransfer(twoBanks, transfer);
  expect(walletBalances(data)).toEqual({ cash: 600_000, account: 1_900_000, mb: 300_000 });
  expect(totalBalance(data)).toBe(totalBalance(twoBanks));
  expect(data.transactions).toEqual([]);
  expect(removeEntry(data, data.transfers[0].id)).toEqual(twoBanks);
  for (const bad of [{ to: 'account' }, { to: '' }, { amount: 0 }]) {
    expect(() => addTransfer(twoBanks, { ...transfer, ...bad })).toThrow();
  }
});

test('danh sách đã ghi xếp ngày mới trước', () => {
  const data = add(addTransfer(add(twoBanks), transfer), { date: '2026-01-01' });
  expect(entriesOf(data).map((t) => t.date)).toEqual(['2026-01-16', '2026-01-15', '2026-01-01']);
});

test('từ chối ngân hàng trống tên, trùng tên, hoặc bỏ ngân hàng đang có', () => {
  const rename = (name: string) => () =>
    setWallets(twoBanks, [twoBanks.banks[0], { id: 'mb', name }], twoBanks.openingBalances);
  expect(rename('MB')).not.toThrow();
  for (const name of [' ', 'vietcombank', 'Tiền mặt']) expect(rename(name)).toThrow();
  expect(() => setWallets(twoBanks, [], twoBanks.openingBalances)).toThrow();
});

test('dữ liệu bản 1 trên máy giữ nguyên số dư và giao dịch', () => {
  const v1 = {
    version: 1,
    openingBalances: { cash: 5_000_000, account: 1_000_000 },
    categories: [{ id: 'sua', name: 'Sữa' }],
    transactions: [
      { id: 'a', kind: 'expense', amount: 50_000, wallet: 'cash', categoryId: 'sua', note: '', date: '2026-12-25' },
      { id: 'b', kind: 'income', amount: 200_000, wallet: 'account', categoryId: null, note: '', date: '2026-12-25' },
    ],
  };
  const data = parseSaved(JSON.stringify(v1));
  expect(walletBalances(data)).toEqual({ cash: 4_950_000, account: 1_200_000 });
  expect(data.transactions).toEqual(v1.transactions);
  expect(data.categories[0]).toEqual(v1.categories[0]);
  expect(parseSaved(JSON.stringify(data))).toEqual(data);
});

test('sửa khoản giữ nguyên id, đổi được từ chi sang chuyển tiền', () => {
  const data = add(twoBanks);
  const { id } = data.transactions[0];
  const edited = addTransfer(removeEntry(data, id), transfer, id);
  expect(edited.transactions).toEqual([]);
  expect(edited.transfers).toEqual([{ ...transfer, id }]);
  expect(walletBalances(edited)).toEqual({ cash: 600_000, account: 1_900_000, mb: 300_000 });
});

test('tìm khoản theo tên, ví, ghi chú, ngày, số tiền; không cần gõ dấu', () => {
  const data = addTransfer(add(twoBanks, { note: 'Đá bóng', categoryId: 'the-thao' }), transfer);
  const found = (query: string) => searchEntries(data, query).map((t) => t.id);
  const [expense, moved] = [[data.transactions[0].id], [data.transfers[0].id]];
  for (const q of ['da bong', 'THỂ THAO', '15/01/2026', '50.000', '50000', 'tien mat bong']) {
    expect(found(q)).toEqual(expense);
  }
  expect(found('chuyen vietcombank')).toEqual(moved);
  expect(found('  ')).toEqual([]);
  const filtered = (filter: EntryFilter, query = '') => searchEntries(data, query, filter).map((t) => t.id);
  expect(filtered({ categoryId: 'the-thao' })).toEqual(expense);
  expect(filtered({ wallet: transfer.from })).toEqual(moved);
  expect(filtered({ from: '2026-01-15', to: '2026-01-15' }, 'bong')).toEqual(expense);
  expect(filtered({ from: '2027-01-01' })).toEqual([]);
  expect(found('cà phê')).toEqual([]);
});

test('khoản lặp lại: ghi bù các tháng đã qua, mỗi tháng một lần, tháng ngắn lấy ngày cuối', () => {
  const input = {
    kind: 'expense' as const, amount: 100_000, wallet: 'cash', categoryId: 'khac', note: 'Nhà', date: '2026-01-31',
  };
  const data = addRecurring(start, input, 'month', '2026-03-30');
  expect(data.transactions.map((t) => t.date)).toEqual(['2026-02-28', '2026-01-31']);
  expect(data.recurring![0].next).toBe('2026-03-31');
  expect(applyRecurring(data, '2026-03-30')).toBe(data);

  const later = applyRecurring(data, '2026-04-30');
  expect(later.transactions.slice(0, 2).map((t) => t.date)).toEqual(['2026-04-30', '2026-03-31']);
  expect(new Set(later.transactions.map((t) => t.id)).size).toBe(4);
  expect(applyRecurring(later, '2026-04-30')).toBe(later);
  expect(parseSaved(JSON.stringify(later))).toEqual(later);
  expect(addRecurring(start, { ...input, date: '2026-12-15' }, 'month', '2026-12-15').recurring![0].next).toBe('2027-01-15');
});

test('sửa khoản lặp lại: chỉ đổi các lần sau, giữ ngày cuối tháng, không cho chọn ngày đã qua', () => {
  const data = addRecurring(
    start, { kind: 'expense', amount: 100_000, wallet: 'cash', categoryId: 'khac', note: '', date: '2026-01-31' }, 'month', '2026-01-31',
  );
  const { id, next } = data.recurring![0];
  expect(next).toBe('2026-02-28');
  const edited = editRecurring(data, id, { ...data.recurring![0], amount: 120_000, note: ' mới ', next }, '2026-02-01');
  expect(edited.transactions).toBe(data.transactions);
  expect(applyRecurring(edited, '2026-03-31').transactions.map((t) => [t.date, t.amount, t.note])).toEqual([
    ['2026-03-31', 120_000, 'mới'], ['2026-02-28', 120_000, 'mới'], ['2026-01-31', 100_000, ''],
  ]);
  const moved = editRecurring(data, id, { ...data.recurring![0], next: '2026-03-05' }, '2026-02-01');
  expect(applyRecurring(moved, '2026-04-05').transactions.map((t) => t.date)).toEqual(['2026-04-05', '2026-03-05', '2026-01-31']);
  expect(parseSaved(JSON.stringify(moved))).toEqual(moved);

  const bad = (over: object) => () => editRecurring(data, id, { ...data.recurring![0], ...over }, '2026-02-01');
  expect(bad({ next: '2026-02-01' })).toThrow('ngày mai');
  expect(bad({ next: '2026-02-30' })).toThrow('Ngày');
  expect(bad({ amount: 0 })).toThrow('Số tiền');
  expect(bad({ wallet: 'la' })).toThrow('ví');

  // Khoản theo tuần đổi sang tháng: lấy ngày của lần tới, không lấy ngày ghi đầu tiên.
  const weekly = addRecurring(start, { kind: 'expense', amount: 1, wallet: 'cash', categoryId: 'khac', note: '', date: '2026-01-03' }, 'week', '2026-01-25');
  const item = weekly.recurring![0];
  expect(item.next).toBe('2026-01-31');
  const monthly = editRecurring(weekly, item.id, { ...item, every: 'month', wallet: 'account', categoryId: 'sua' }, '2026-01-25');
  expect(applyRecurring(monthly, '2026-03-31').transactions.slice(0, 3).map((t) => [t.date, t.wallet, t.categoryId])).toEqual([
    ['2026-03-31', 'account', 'sua'], ['2026-02-28', 'account', 'sua'], ['2026-01-31', 'account', 'sua'],
  ]);
});

test('vay nợ đổi số dư ví, không thành thu chi, gộp theo người', () => {
  const debt = (over: object) => ({
    type: 'lend' as const, person: 'Nam', amount: 200_000, wallet: 'cash', note: '', date: '2026-01-15', ...over,
  });
  let data = addDebt(start, debt({}));
  expect(walletBalances(data).cash).toBe(300_000);
  data = addDebt(data, debt({ type: 'collect', person: 'nam ', amount: 50_000 }));
  data = addDebt(data, debt({ type: 'borrow', person: 'Lan', wallet: 'account' }));
  expect(walletBalances(data)).toEqual({ cash: 350_000, account: 2_200_000 });
  expect(debtsByPerson(data)).toEqual([{ person: 'Lan', owed: -200_000 }, { person: 'nam', owed: 150_000 }]);
  expect(data.transactions).toEqual([]);
  expect(parseSaved(JSON.stringify(data))).toEqual(data);

  data = addDebt(data, debt({ type: 'repay', person: 'Lan', wallet: 'account' }));
  expect(debtsByPerson(data).map((p) => p.person)).toEqual(['nam']);
  expect(() => addDebt(start, debt({ person: ' ' }))).toThrow();
  expect(() => parseSaved(JSON.stringify({ ...data, debts: [{ ...debt({}), id: 'x', type: 'cho' }] }))).toThrow();
});

test('mục tiêu tiết kiệm của ví được lưu lại, đổi tên ví không làm mất, số sai thì từ chối', () => {
  const withGoal = (goal: number) => setWallets(start, [{ ...start.banks[0], goal }], start.openingBalances);
  const data = parseSaved(JSON.stringify(withGoal(5_000_000)));
  expect(data.banks[0].goal).toBe(5_000_000);
  const renamed = setWallets(data, [{ ...data.banks[0], name: 'Quỹ mua xe' }], data.openingBalances);
  expect(renamed.banks[0]).toEqual({ id: 'account', name: 'Quỹ mua xe', goal: 5_000_000 });
  expect(() => withGoal(-1)).toThrow();
});

test('dữ liệu cũ được thêm khoản nhỏ có sẵn một lần: không trùng tên, khoản đã xoá không hiện lại', () => {
  const { hasPresets: _, ...old } = add({
    ...start, categories: [{ id: 'cua-toi', name: 'ăn uống' }, { id: 'sua', name: 'Sữa' }, { id: 'khac', name: 'Khác' }],
  });
  const data = parseSaved(JSON.stringify(old));
  const names = data.categories.map((c) => c.name.toLowerCase());
  expect(names).toHaveLength(13);
  expect(new Set(names).size).toBe(13);
  expect(names.at(-1)).toBe('khác');
  expect(data.transactions).toEqual(old.transactions);

  const removed = parseSaved(JSON.stringify(removeCategory(data, 'y-te')));
  expect(removed.categories.filter((c) => !c.deleted)).toHaveLength(12);
});

test('xoá khoản nhỏ giữ nguyên khoản đã ghi, số dư, khoản lặp lại; tạo lại cùng tên được', () => {
  const input = { kind: 'expense' as const, amount: 1000, wallet: 'cash', categoryId: 'sua', note: '', date: '2026-01-15' };
  const before = addRecurring(start, input, 'month', '2026-01-15');
  const data = removeCategory(before, 'sua');
  expect(data.transactions).toEqual(before.transactions);
  expect(totalBalance(data)).toBe(totalBalance(before));
  expect(applyRecurring(data, '2026-02-15').transactions).toHaveLength(2);
  expect(saveCategory(data, { id: 'moi', name: 'Sữa' }).categories.at(-1)?.id).toBe('moi');
});

test('chỉ xoá được ví đã hết tiền; khoản cũ còn tên ví, tổng không đổi, ví có tiền lại thì hiện lại', () => {
  const before = addTransfer(start, { from: 'account', to: 'cash', amount: 2_000_000, note: '', date: '2026-01-15' });
  expect(() => removeWallet(start, 'account')).toThrow('2.000.000 đ');
  const monthly = addRecurring(before, {
    kind: 'expense', amount: 1000, wallet: 'account', categoryId: 'sua', note: '', date: '2026-01-15',
  }, 'month', '2026-01-15');
  expect(() => removeWallet({ ...monthly, transactions: [] }, 'account')).toThrow('lặp lại');

  const data = parseSaved(JSON.stringify(removeWallet(before, 'account')));
  expect(walletsOf(data).map((w) => w.id)).toEqual(['cash']);
  expect(totalBalance(data)).toBe(totalBalance(before));
  expect(describeEntry(data, data.transfers[0]).wallet).toBe('Tài khoản → Tiền mặt');
  expect(setWallets(data, [...data.banks, { id: 'moi', name: 'Tài khoản' }], { ...data.openingBalances, moi: 0 }).banks).toHaveLength(2);
  expect(walletsOf(removeEntry(data, data.transfers[0].id)).map((w) => w.id)).toEqual(['cash', 'account']);
});

test('khoản lặp lại theo tuần và theo năm ghi đúng ngày, kể cả 29/2', () => {
  const input = { kind: 'expense' as const, amount: 1000, wallet: 'cash', categoryId: 'sua', note: '' };
  const dates = (d: FinanceData) => d.transactions.map((t) => t.date);
  expect(dates(addRecurring(start, { ...input, date: '2026-12-20' }, 'week', '2027-01-05'))).toEqual(['2027-01-03', '2026-12-27', '2026-12-20']);
  const yearly = addRecurring(start, { ...input, date: '2028-02-29' }, 'year', '2032-03-01');
  expect(dates(yearly)).toEqual(['2032-02-29', '2031-02-28', '2030-02-28', '2029-02-28', '2028-02-29']);
  expect(yearly.transactions[0]).not.toHaveProperty('every');
  expect(parseSaved(JSON.stringify(yearly))).toEqual(yearly);
});

test('số tiền rút gọn cho ô lịch', () => {
  expect([500, 45_000, 145_000, 999_600, 1_250_000, 12_400_000, 2_000_000_000].map(shortVnd))
    .toEqual(['0,5k', '45k', '145k', '1tr', '1,3tr', '12,4tr', '2tỷ']);
});

test('sự kiện: không trùng tên, xoá thì khoản đã ghi còn nguyên, khoản lặp lại chỉ gắn lần đầu', () => {
  const data = saveEvent(start, { id: 'dl', name: ' Đà Lạt ' });
  expect(data.events).toEqual([{ id: 'dl', name: 'Đà Lạt' }]);
  expect(() => saveEvent(data, { id: 'x', name: 'đà lạt' })).toThrow('đã có');
  expect(() => saveEvent(data, { id: 'x', name: ' ' })).toThrow();

  const spent = add(data, { eventId: 'dl' });
  expect(parseSaved(JSON.stringify(spent)).transactions[0].eventId).toBe('dl');
  const removed = removeEvent(spent, 'dl');
  expect(removed.events).toEqual([]);
  expect(removed.transactions[0].eventId).toBeUndefined();
  expect(totalBalance(removed)).toBe(totalBalance(spent));

  const input = { kind: 'expense' as const, amount: 1000, wallet: 'cash', categoryId: 'sua', note: '', date: '2026-01-01', eventId: 'dl' };
  expect(addRecurring(data, input, 'week', '2026-01-08').transactions.map((t) => t.eventId)).toEqual([undefined, 'dl']);
});

test('hẹn ngày trả: lấy theo lần vay ghi gần nhất, không được trước ngày vay, trả xong thì hết', () => {
  const input = { type: 'lend' as const, person: 'Nam', amount: 100_000, wallet: 'cash', note: '', date: '2026-01-10' };
  let data = addDebt(start, { ...input, due: '2026-02-01' });
  data = addDebt(data, { ...input, due: '2026-03-01' });
  expect(debtsByPerson(parseSaved(JSON.stringify(data)))).toEqual([{ person: 'Nam', owed: 200_000, due: '2026-03-01' }]);
  expect(() => addDebt(start, { ...input, due: '2026-01-09' })).toThrow('hẹn trả');
  expect(debtsByPerson(addDebt(data, { ...input, type: 'collect', amount: 200_000 }))).toEqual([]);
});

test('mục thu: dữ liệu cũ được thêm một lần, khoản thu cũ giữ nguyên; mục thu và mục chi không lẫn nhau', () => {
  const { hasIncomePresets: _, ...rest } = add(start, { kind: 'income' });
  const old = { ...rest, categories: rest.categories.filter((c) => !c.income) };
  const data = parseSaved(JSON.stringify(old));
  expect(data.categories.slice(0, old.categories.length)).toEqual(old.categories);
  expect(data.categories.filter((c) => c.income)).toHaveLength(6);
  expect(data.transactions).toEqual(old.transactions);
  expect(totalBalance(data)).toBe(totalBalance(start) + 50_000);
  const removed = parseSaved(JSON.stringify(removeCategory(data, 'luong')));
  expect(removed.categories.filter((c) => c.income && !c.deleted)).toHaveLength(5);

  const paid = add(data, { kind: 'income', categoryId: 'luong' });
  expect(describeEntry(paid, paid.transactions[0]).title).toBe('Lương');
  expect(add(data, { kind: 'income', categoryId: 'sua' }).transactions[0].categoryId).toBeNull();
  expect(() => add(data, { categoryId: 'luong' })).toThrow('khoản nhỏ');
  expect(saveCategory(data, { id: 'x', name: 'Sữa', income: true }).categories.at(-1)?.id).toBe('x');
});

test('số dư cuối một ngày chỉ tính các khoản tới ngày đó', () => {
  let data = add(start, { kind: 'expense', amount: 100_000, date: '2026-01-10' });
  data = addDebt(data, { type: 'borrow', person: 'Nam', amount: 50_000, wallet: 'cash', note: '', date: '2026-01-20' });
  expect(balanceAt(data, '2026-01-09')).toBe(2_500_000);
  expect(balanceAt(data, '2026-01-10')).toBe(2_400_000);
  expect(balanceAt(data, '2026-01-31')).toBe(totalBalance(data));
});

test('đưa khoản nhỏ lên đầu, không mất khoản nào', () => {
  const { categories } = moveCategoryFirst(EMPTY_DATA, 'khac');
  expect(categories[0].id).toBe('khac');
  expect(categories).toHaveLength(EMPTY_DATA.categories.length);
});

test('hạn của mục tiêu: chia đều số còn thiếu theo tháng, làm tròn lên nghìn', () => {
  const wallet = { id: 'account', name: 'Quỹ', goal: 10_000_000, goalDate: '2027-06-30' };
  expect(savingPerMonth(wallet, 4_000_000, '2026-12-25')).toBe(1_000_000);
  expect(savingPerMonth(wallet, 3_999_999, '2026-12-25')).toBe(1_001_000);
  expect(savingPerMonth(wallet, 0, '2027-06-29')).toBe(10_000_000); // còn trong tháng cuối
  expect(savingPerMonth(wallet, 0, '2027-06-30')).toBeNull();
  expect(savingPerMonth(wallet, 10_000_000, '2026-12-25')).toBeNull();
  const data = setWallets(start, [wallet], start.openingBalances);
  expect(parseSaved(JSON.stringify(data))).toEqual(data);
  expect(() => setWallets(start, [{ ...wallet, goalDate: '2027-02-30' }], start.openingBalances)).toThrow('Hạn');
});

test('khoản không tính vào báo cáo vẫn trừ ví, và còn nguyên sau khi lưu rồi đọc lại', () => {
  const data = addTransaction(parseSaved(null), {
    kind: 'expense', amount: 90_000, wallet: 'cash', categoryId: 'khac', note: 'mua hộ', date: '2026-12-22', unreported: true,
  });
  expect(walletBalances(data).cash).toBe(-90_000);
  expect(parseSaved(JSON.stringify(data)).transactions[0].unreported).toBe(true);
});

test('gộp mục: khoản đã ghi và khoản lặp lại chuyển theo, tổng tiền không đổi, không gộp lẫn thu với chi', () => {
  const input = { kind: 'expense', amount: 20_000, wallet: 'cash', categoryId: 'sua', note: '', date: '2026-12-22' } as const;
  const before = addRecurring(addTransaction(parseSaved(null), input), input, 'month', '2026-12-22');
  const after = mergeCategory(before, 'sua', 'khac');
  expect(after.transactions.map((t) => t.categoryId)).toEqual(['khac', 'khac']);
  expect(after.recurring![0].categoryId).toBe('khac');
  expect(after.categories.find((c) => c.id === 'sua')!.deleted).toBe(true);
  expect(walletBalances(after)).toEqual(walletBalances(before));
  expect(() => mergeCategory(before, 'sua', 'thu-khac')).toThrow('Hãy chọn mục khác');
  expect(() => mergeCategory(before, 'sua', 'sua')).toThrow('Hãy chọn mục khác');
});
