import type { Task } from '../schedule/model';
import { removeKind, kindsOf } from '../schedule/kinds';
import { addBook, openBook, removeBook } from './books';
import {
  addRecurring, addTransaction, deleteEntries, EMPTY_DATA, parseSaved, removeCategory, removeEvent, removeWallet, saveEvent, setWallets, stopRecurring, throwAway, toDateString, type FinanceData,
} from './model';
import { binOf, daysLeft, restoreRemoved, tasksOf, tidyTrash } from './trash';
import { removePlanItem, savePlanItem } from './trip';

const today = toDateString(new Date());
const start = parseSaved(null);
const spend = (d: FinanceData, id: string, eventId?: string) =>
  addTransaction(d, { kind: 'expense', amount: 1000, wallet: 'cash', categoryId: 'khac', note: '', date: today, eventId }, id);
const back = (d: FinanceData, i = 0) => restoreRemoved(d, binOf(d)[i], today);
const item = { id: 'cho', type: 'eat' as const, name: 'Phở', place: '', date: '2099-01-02', time: '08:00', cost: 5, taskId: 7 };

jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: {} }));

test('chuyến đi: xoá rồi lấy lại thì còn kế hoạch, các khoản gắn lại, lời nhắc chưa tới được đặt lại', () => {
  const trip = spend(savePlanItem(saveEvent(start, { id: 'di', name: 'Đà Lạt' }), 'di', item), 'a', 'di');
  const gone = parseSaved(JSON.stringify(removeEvent(trip, 'di')));
  expect(gone.events).toEqual([]);
  expect(tasksOf(gone, gone.bin![0], new Date())).toEqual([{ id: 7, title: 'Đà Lạt: Phở', day: '2099-01-02', time: '08:00', repeat: 'none', doneDays: [] }]);
  const again = back(gone);
  expect(again).toMatchObject({ events: trip.events, transactions: [{ id: 'a', eventId: 'di' }], bin: [] });

  const less = removePlanItem(trip, 'di', 'cho');
  expect(back(less).events![0].plan).toEqual([item]);
  expect(() => back(removeEvent(less, 'di'), 1)).toThrow('lấy lại chuyến đi trước');
  expect(() => back(saveEvent(gone, { id: 'moi', name: 'Đà Lạt' }))).toThrow('đã có rồi'); // trùng tên thì vẫn nằm trong Thùng rác
});

test('mục, ví, nhóm việc, món cần mua, sổ, việc đều lấy lại được', () => {
  const category = removeCategory(start, 'an-uong');
  expect(back(category).categories.find((x) => x.id === 'an-uong')!.deleted).toBeUndefined();

  const wallet = setWallets(start, removeWallet(start, 'account').banks, start.openingBalances);
  expect(wallet.bin).toHaveLength(1);
  expect(back(wallet).banks.find((x) => x.id === 'account')!.deleted).toBeUndefined();

  const kind = removeKind(start, kindsOf(start)[0].id);
  expect(kindsOf(back(kind)).map((k) => k.id).sort()).toEqual(kindsOf(start).map((k) => k.id).sort());

  expect(back(throwAway(start, { type: 'shop', item: { id: 's', name: 'Sữa' } })).shopping).toEqual([{ id: 's', name: 'Sữa' }]);

  const two = openBook(spend(addBook(start, 'Quán', today), 'x'), 'main', today);
  const book = removeBook(two, two.books![0].id);
  expect(back(book).books![0].data.transactions).toHaveLength(1);

  const task: Task = { id: 9, title: 'Học', day: today, time: '08:00', repeat: 'none', doneDays: [today] };
  const thrown = throwAway(start, { type: 'task', item: task });
  expect(tasksOf(thrown, thrown.bin![0], new Date())).toEqual([task]);
  expect(back(thrown).bin).toEqual([]);
});

test('khoản lặp lại nằm trong Thùng rác qua vài kỳ thì lấy lại không ghi bù', () => {
  const d = addRecurring(start, { kind: 'expense', amount: 100, wallet: 'cash', categoryId: 'khac', note: '', date: today }, 'month', today);
  const gone = stopRecurring(d, d.recurring![0].id);
  const late = '2099-05-05';
  expect(restoreRemoved(gone, gone.bin![0], late).recurring![0].next > late).toBe(true);
});

test('sổ nào thấy đồ xoá của sổ đó, việc và nhóm thì sổ nào cũng thấy', () => {
  const d = throwAway(removeCategory(start, 'an-uong'), { type: 'task', item: { id: 1, title: 'x', day: today, time: '08:00', repeat: 'none', doneDays: [] } });
  expect(binOf(d)).toHaveLength(2);
  expect(binOf(addBook(d, 'Quán', today)).map((r) => r.type)).toEqual(['task']);
});

test('quá 30 ngày thì tự bỏ, khoản xoá từ bản cũ tính từ hôm nay; không có gì đổi thì trả về đúng dữ liệu cũ', () => {
  const d = removeCategory(deleteEntries(spend(spend(start, 'a'), 'b'), new Set(['a']), '2026-11-26'), 'an-uong');
  const aged = { ...d, trash: [...d.trash!, { ...d.transactions[0], id: 'cu' }], bin: [{ ...d.bin![0], at: '2026-11-27' }] };
  const tidy = tidyTrash(aged, '2026-12-26');
  expect(tidy.trash!.map((t) => [t.id, t.deletedAt])).toEqual([['cu', '2026-12-26']]);
  expect(tidy.bin).toHaveLength(1);
  expect(tidyTrash(tidy, '2026-12-26')).toBe(tidy);
  expect(tidyTrash(tidy, '2026-12-27').bin).toEqual([]);
  expect(daysLeft('2026-11-27', '2026-12-26')).toBe(1);
  const cased = { ...EMPTY_DATA, books: [{ id: 'k', name: 'Khác', data: aged }] };
  expect(tidyTrash(cased, '2026-12-26').books![0].data.trash).toHaveLength(1);
});
