import { parseBackup, type Backup } from '../finance/backup';
import { addBook, openBook, removeBook } from '../finance/books';
import {
  addRecurring, addTransaction, addTransfer, applyRecurring, deleteEntries, entriesOf, parseSaved, removeCategory, removeEvent, saveCategory, saveEvent, setWallets, totalBalance, type FinanceData,
} from '../finance/model';
import type { Task } from '../schedule/model';
import { mergeBackup, toText, withGlobalIds } from './merge';

const today = '2026-12-26';
const start = parseSaved(null);
const spend = (data: FinanceData, amount: number, id?: string) =>
  addTransaction(data, { kind: 'expense', amount, wallet: 'cash', categoryId: 'khac', note: '', date: today }, id);
const task = (id: number, title: string, more: Partial<Task> = {}): Task => ({ id: 2e12 + id, title, day: today, time: '08:00', repeat: 'daily', doneDays: [], ...more });
const of = (finance: FinanceData, tasks: Task[] = []): Backup => ({ finance, tasks });
const ids = (b: Backup) => b.finance.transactions.map((t) => t.id).sort();

test('hai máy cùng ghi khoản, cùng thêm việc: giữ đủ cả hai', () => {
  const base = of(spend(start, 1, 'cu'), [task(1, 'Học')]);
  const a = of(spend(base.finance, 2, 'may-a'), [...base.tasks, task(2, 'Gym')]);
  const b = of(spend(base.finance, 3, 'may-b'), [...base.tasks, task(3, 'Thi')]);
  const merged = mergeBackup(base, a, b);
  expect(ids(merged)).toEqual(['cu', 'may-a', 'may-b']);
  expect(merged.tasks.map((t) => t.title).sort()).toEqual(['Gym', 'Học', 'Thi']);
  expect(toText(mergeBackup(base, a, a))).toBe(toText(a));
});

test('một máy xoá thì máy kia cũng xoá; vừa xoá vừa sửa thì giữ bản sửa và không còn ở Khoản đã xoá', () => {
  const base = of(spend(spend(start, 1, 'x'), 2, 'y'), [task(1, 'Học')]);
  const a = of(deleteEntries(base.finance, new Set(['x', 'y'])));
  const b = of({ ...base.finance, transactions: base.finance.transactions.map((t) => (t.id === 'y' ? { ...t, note: 'sửa' } : t)) }, base.tasks);
  for (const merged of [mergeBackup(base, a, b), mergeBackup(base, b, a)]) {
    expect(merged.finance.transactions).toMatchObject([{ id: 'y', note: 'sửa' }]);
    expect(merged.finance.trash!.map((t) => t.id)).toEqual(['x']);
    expect(merged.tasks).toEqual([]);
  }
});

test('Thùng rác: hai máy cùng xoá thì còn đủ, thứ máy kia vừa sửa thì không nằm trong Thùng rác', () => {
  const two = saveEvent(saveEvent(start, { id: 'e1', name: 'Huế' }), { id: 'e2', name: 'Đà Lạt' });
  const a = removeEvent(removeEvent(two, 'e1'), 'e2');
  const b = removeCategory(saveEvent(two, { id: 'e2', name: 'Đà Lạt', people: 3 }), 'an-uong');
  const { finance } = mergeBackup(of(two), of(a), of(b));
  expect(finance.events).toEqual([{ id: 'e2', name: 'Đà Lạt', people: 3 }]);
  expect(finance.bin!.map((r) => r.item.id).sort()).toEqual(['an-uong', 'e1']);
});

test('một việc: máy này tích, máy kia đổi giờ thì giữ cả hai; bỏ tích cũng sang máy kia', () => {
  const base = of(start, [task(1, 'Học', { doneDays: ['2026-12-24'] })]);
  const a = of(start, [task(1, 'Học', { doneDays: [today] })]);
  const b = of(start, [task(1, 'Học', { time: '09:00', doneDays: ['2026-12-24'] })]);
  expect(mergeBackup(base, a, b).tasks).toEqual([task(1, 'Học', { time: '09:00', doneDays: [today] })]);
  expect(mergeBackup(base, b, a).tasks).toEqual([task(1, 'Học', { time: '09:00', doneDays: [today] })]);
});

test('mỗi máy mở một sổ: đổi sổ không phải thay đổi, khoản vào đúng sổ, máy nào giữ sổ đang mở của máy đó', () => {
  const two = addBook(spend(start, 1, 'chinh'), 'Quán', today);
  const base = of(openBook(two, 'main', today));
  expect(toText(of(two))).toBe(toText(base));
  const merged = mergeBackup(base, of(spend(two, 5, 'quan')), of(spend(base.finance, 7, 'nha')));
  expect(merged.finance.bookName).toBe('Quán');
  expect(ids(merged)).toEqual(['quan']);
  expect(merged.finance.books![0].data.transactions.map((t) => t.id).sort()).toEqual(['chinh', 'nha']);
  // Máy kia xoá sổ đang mở ở máy này thì về sổ còn lại.
  expect(mergeBackup(base, of(two), of(removeBook(base.finance, two.bookId!))).finance.bookName).toBe('Sổ chính');
});

test('khoản lặp lại: hai máy cùng tự ghi thì chỉ có một; máy kia ghi rồi xoá thì không hiện lại', () => {
  const base = of(addRecurring(start, { kind: 'expense', amount: 100, wallet: 'cash', categoryId: 'khac', note: '', date: '2026-11-30' }, 'month', '2026-11-30'));
  const a = of(applyRecurring(base.finance, '2026-12-31'));
  const b = of(applyRecurring(base.finance, '2026-12-31'));
  expect(mergeBackup(base, a, b).finance.transactions).toHaveLength(2);
  expect(mergeBackup(null, a, b).finance.transactions).toHaveLength(2);
  const gone = of(deleteEntries(b.finance, new Set([`${base.finance.recurring![0].id}-2026-12-30`])));
  expect(mergeBackup(base, a, gone).finance.transactions).toHaveLength(1);
  expect(mergeBackup(base, gone, a).finance.transactions).toHaveLength(1);
});

test('đăng nhập lần đầu mà hai bên đều có dữ liệu: giữ đủ, chỗ khác nhau theo tài khoản', () => {
  const local = of({ ...spend(start, 1, 'may'), openingBalances: { ...start.openingBalances, cash: 5 }, monthStart: 5 });
  const remote = of({ ...spend(start, 2, 'tk'), openingBalances: { ...start.openingBalances, cash: 900 }, budget: 7 });
  const merged = mergeBackup(null, local, remote).finance;
  expect(merged).toMatchObject({ budget: 7, monthStart: 5 });
  expect(merged.openingBalances.cash).toBe(900);
  expect(merged.transactions).toHaveLength(2);
  expect(merged.categories).toHaveLength(start.categories.length);
});

test('việc đánh số kiểu cũ: cùng nội dung thì hai máy ra cùng số, chỗ trong chuyến đi trỏ theo, việc trùng tên vẫn đủ', () => {
  const place = { id: 'p', type: 'eat' as const, name: 'Lẩu', place: '', date: today, time: '19:00', cost: 0 };
  const trip = (taskId: number) => saveEvent(start, { id: 'dl', name: 'Đà Lạt', plan: [{ ...place, taskId }, { ...place, id: 'q', taskId: 99 }] });
  const old = (id: number, title: string) => ({ ...task(0, title), id });
  const a = withGlobalIds(of(trip(8), [old(7, 'Sữa'), old(8, 'Lẩu'), old(9, 'Sữa')]));
  const b = withGlobalIds(of(trip(1), [old(1, 'Lẩu'), old(2, 'Sữa'), old(3, 'Sữa')]));
  expect(toText(a)).toBe(toText(b));
  expect(new Set(a.tasks.map((t) => t.id)).size).toBe(3);
  expect(a.finance.events![0].plan!.map((x) => x.taskId)).toEqual([a.tasks[1].id, undefined]);
  expect(withGlobalIds(a)).toBe(a);
});

test('hai máy thao tác ngẫu nhiên, lúc có mạng lúc không: cuối cùng luôn giống nhau, đọc lại được, không mất khoản nào', () => {
  let seed = 11;
  const random = (n: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * n);
  for (let round = 0; round < 40; round++) {
    let n = 0;
    let server: Backup | null = null;
    const device = () => ({ now: of(start) as Backup, base: null as Backup | null });
    const devices = [device(), device()];
    const deleted = new Set<string>();
    const made = new Set<string>();
    const sync = (d: (typeof devices)[number]) => {
      if (server) d.now = mergeBackup(d.base, d.now, server);
      server = parseBackup(toText(d.now));
      d.base = server;
    };
    for (let step = 0; step < 60; step++) {
      const d = devices[random(2)];
      let f = d.now.finance;
      const list = entriesOf(f);
      const id = `k${round}-${step}`;
      switch (random(12)) {
        case 0: case 1: case 2: f = spend(f, 1 + random(1000), id); made.add(id); break;
        case 3: if (list.length) { const x = list[random(list.length)].id; f = deleteEntries(f, new Set([x])); deleted.add(x); } break;
        case 4: f = saveCategory(f, { id: `m${n}`, name: `Mục ${round}-${n++}` }); break;
        case 5: f = setWallets(f, [...f.banks, { id: `v${n}`, name: `Ví ${n}` }], { ...f.openingBalances, [`v${n++}`]: random(500) }); break;
        case 6: if (f.banks.length) { f = addTransfer(f, { from: 'cash', to: f.banks[random(f.banks.length)].id, amount: 5, note: '', date: today }, id); made.add(id); } break;
        case 7: f = saveEvent(f, { id: `s${random(3)}`, name: `Chuyến ${random(9000)}` }); break;
        case 8: if (f.events?.length) f = removeEvent(f, f.events[0].id); break;
        case 9: f = f.books?.length ? openBook(f, f.books[random(f.books.length)].id, today) : addBook(f, `Sổ ${round}-${n++}`, today); break;
        case 10: d.now = { ...d.now, tasks: d.now.tasks.length > 3 ? d.now.tasks.slice(1) : [...d.now.tasks, task(++n + round * 1000, `Việc ${n}`)] }; break;
        default: f = { ...f, monthStart: 1 + random(28), budget: random(100) };
      }
      d.now = { ...d.now, finance: f };
      if (random(4) === 0) sync(d);
    }
    for (const d of [...devices, ...devices]) sync(d);
    const [a, b] = devices.map((d) => d.now);
    expect(toText(a)).toBe(toText(b));
    expect(toText(parseBackup(toText(a)))).toBe(toText(a));
    const books = [a.finance, ...(a.finance.books ?? []).map((x) => x.data)];
    const all = books.flatMap((x) => entriesOf(x).map((t) => t.id));
    expect(new Set(all).size).toBe(all.length);
    for (const id of made) if (!deleted.has(id)) expect(all).toContain(id);
    expect(books.every((x) => Number.isInteger(totalBalance(x)))).toBe(true);
  }
});
