import {
  addDebt, addTransaction, addTransfer, deleteEntries, editEntries, EMPTY_DATA, entriesOf, parseSaved, removeEntries, restoreEntries, walletBalances,
} from './model';

const base = { amount: 10_000, wallet: 'cash', note: '', date: '2026-12-26' };
let data = addTransaction(EMPTY_DATA, { ...base, kind: 'expense', categoryId: 'sua' }, 'chi');
data = addTransaction(data, { ...base, kind: 'income', categoryId: 'luong' }, 'thu');
data = addTransfer(data, { from: 'cash', to: 'account', amount: 10_000, note: '', date: base.date }, 'chuyen');
data = addDebt(data, { type: 'borrow', person: 'Nam', amount: 10_000, wallet: 'cash', note: '', date: base.date }, 'no');
const all = new Set(['chi', 'thu', 'chuyen', 'no']);

test('đổi mục chỉ đụng khoản cùng loại, đổi ví giữ nguyên chuyển tiền', () => {
  const moved = editEntries(data, all, { categoryId: 'an-uong' });
  expect(moved.transactions.map((t) => [t.id, t.categoryId])).toEqual([['thu', 'luong'], ['chi', 'an-uong']]);
  const wallet = editEntries(data, all, { wallet: 'account' });
  expect(walletBalances(wallet)).toMatchObject({ cash: -10_000, account: 20_000 });
  expect(wallet.transfers).toEqual(data.transfers);
  expect(() => editEntries(data, all, { wallet: 'la' })).toThrow();
  expect(() => editEntries(data, all, { categoryId: 'la' })).toThrow();
});

test('xoá nhiều rồi hoàn tác thì sổ như cũ, khoản ghi thêm vẫn còn', () => {
  const gone = removeEntries(data, all);
  expect(entriesOf(gone)).toEqual([]);
  expect(entriesOf(restoreEntries(gone, entriesOf(data)))).toEqual(entriesOf(data));
  const added = addTransaction(gone, { ...base, kind: 'expense', categoryId: 'sua' }, 'moi');
  expect(entriesOf(restoreEntries(added, entriesOf(data)))).toHaveLength(5);
});

test('khoản đã xoá lấy lại được, giữ tối đa 100, ví đã xoá thì báo', () => {
  const gone = deleteEntries(data, all);
  expect(gone.trash).toHaveLength(4);
  expect(parseSaved(JSON.stringify(gone))).toEqual(gone);
  const back = restoreEntries(gone, gone.trash!);
  expect(entriesOf(back)).toEqual(entriesOf(data));
  expect(back.trash).toEqual([]);
  const old = Array.from({ length: 100 }, (_, i) => ({ ...data.transactions[0], id: `x${i}` }));
  expect(deleteEntries({ ...data, trash: old }, new Set(['chi'])).trash!.map((t) => t.id).slice(0, 2)).toEqual(['chi', 'x0']);
  expect(deleteEntries({ ...data, trash: old }, all).trash).toHaveLength(100);
  const closed = { ...gone, banks: gone.banks.map((b) => ({ ...b, deleted: true })) };
  expect(() => restoreEntries(closed, gone.trash!)).toThrow('đã xoá');
});
