// Gộp dữ liệu của hai máy, không đụng tới mạng hay màn hình.
// So từng khoản với bản lần đồng bộ trước: bên nào đổi thì lấy bên đó, nên không bao giờ phải chọn giữ một bản.
import type { Backup } from '../finance/backup';
import { booksOf, current, SHARED } from '../finance/books';
import type { Book, FinanceData } from '../finance/model';
import { liveIds } from '../finance/trash';
import type { Task } from '../schedule/model';
import { hash } from './plan';

type Item = { id: string | number };
/** Dạng để gộp: mỗi sổ một phần, cài đặt chung để riêng. Máy nào đang mở sổ nào không thuộc dữ liệu chung. */
type Flat = { shared: Partial<FinanceData>; books: Book[]; tasks: Task[] };

/** Chữ của dữ liệu, không phụ thuộc thứ tự trường, để hai máy có cùng dữ liệu thì ra cùng một chữ. */
const stable = (value: unknown): string =>
  JSON.stringify(value, (_, x) =>
    x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x,
  ) ?? '';
const same = (a: unknown, b: unknown) => a === b || stable(a) === stable(b);
const byId = <T extends Item>(a: T, b: T) => (a.id < b.id ? -1 : 1);

function flat({ finance, tasks }: Backup): Flat {
  const shared: Partial<FinanceData> = {};
  for (const key of SHARED) Object.assign(shared, { [key]: finance[key] });
  const books = booksOf(finance).map(({ id, name, data }) => {
    const own = { ...data };
    for (const key of [...SHARED, 'books', 'bookId', 'bookName'] as const) delete own[key];
    return { id, name, data: own };
  });
  return { shared, books: books.sort(byId), tasks };
}

/** Ghép lại, mở sổ `open`; sổ đó không còn thì mở sổ chính. */
function whole({ shared, books, tasks }: Flat, open: string): Backup {
  const book = books.find((b) => b.id === open) ?? books.find((b) => b.id === 'main') ?? books[0];
  const others = books.filter((b) => b !== book);
  return {
    finance: { ...book.data, ...shared, bookId: book.id, bookName: book.name, books: others.length > 0 ? others : undefined },
    tasks,
  };
}

/** Bản gửi lên tài khoản. */
export const toText = (backup: Backup) =>
  stable(whole({ ...flat(backup), tasks: backup.tasks.map((t) => ({ ...t, doneDays: [...t.doneDays].sort() })).sort(byId) }, 'main'));

/** Hai bên cùng đổi một chỗ thì theo `a`. */
const pick = <T>(base: T | undefined, a: T, b: T): T => (same(a, base) ? b : a);

/** Gộp hai danh sách theo id. Một bên xoá thì xoá, trừ khi bên kia vừa sửa chính mục đó. */
function mergeList<T extends Item>(base: T[] = [], a: T[] = [], b: T[] = [], merge: (base: T | undefined, a: T, b: T) => T = pick): T[] {
  const [inBase, inA, inB] = [base, a, b].map((list) => new Map(list.map((x) => [x.id, x])));
  const ids = (list: T[]) => list.map((x) => x.id).join();
  // Thứ tự theo bên đã xếp lại; mục chỉ có ở bên kia thì đứng sau mục liền trước của nó.
  const [first, second] = ids(a) === ids(base) ? [b, a] : [a, b];
  const order = first.map((x) => x.id);
  const known = new Set(order);
  second.forEach((x, i) => {
    if (known.has(x.id)) return;
    known.add(x.id);
    order.splice(i === 0 ? 0 : order.indexOf(second[i - 1].id) + 1, 0, x.id);
  });
  return order.flatMap((id) => {
    const [old, x, y] = [inBase.get(id), inA.get(id), inB.get(id)];
    if (x && y) return merge(old, x, y);
    const left = (x ?? y)!;
    return old && same(left, old) ? [] : left;
  });
}

/** Gộp từng trường. `special` là các trường có cách gộp riêng. */
function mergeFields<T extends object>(base: T | undefined, a: T, b: T, special: { [K in keyof T]?: (base: T[K] | undefined, a: T[K], b: T[K]) => T[K] } = {}): T {
  const merged = {} as T;
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof T>) {
    merged[key] = (special[key] ?? pick)(base?.[key], a[key], b[key]);
  }
  return merged;
}

const list = <T extends Item>(base: T[] | undefined, a: T[] | undefined, b: T[] | undefined) => (a || b ? mergeList(base, a, b) : undefined);

function mergeBook(base: FinanceData | undefined, a: FinanceData, b: FinanceData): FinanceData {
  const merged = mergeFields(base, a, b, {
    banks: mergeList, categories: mergeList, transactions: mergeList, transfers: mergeList,
    debts: list, recurring: list, shopping: list, trash: list,
    openingBalances: (x, y, z) => mergeFields(x, y, z),
    events: (x, y, z) => (y || z ? mergeList(x, y, z, (p, q, r) => mergeFields(p, q, r, { plan: list, packing: list, shares: list })) : undefined),
  });
  // Khoản lặp lại máy này vừa tự ghi, mà máy kia đã ghi kỳ đó rồi xoá đi, thì thôi.
  const has = (d: FinanceData | undefined, id: string) => !!d?.transactions.some((t) => t.id === id);
  const passed = (mine: FinanceData, other: FinanceData) =>
    new Set(mine.transactions.filter((t) =>
      other.recurring?.some((r) => t.id === `${r.id}-${t.date}` && r.next > t.date) && !has(other, t.id) && !has(base, t.id)).map((t) => t.id));
  const drop = new Set([...passed(a, b), ...passed(b, a)]);
  const transactions = merged.transactions.filter((t) => !drop.has(t.id));
  const live = new Set([...transactions, ...merged.transfers, ...(merged.debts ?? [])].map((t) => t.id));
  return { ...merged, transactions, ...(merged.trash && { trash: merged.trash.filter((t) => !live.has(t.id)) }) };
}

function mergeTask(base: Task | undefined, a: Task, b: Task): Task {
  // Ngày đã tích gộp riêng, nên máy này tích xong, máy kia đổi giờ thì giữ được cả hai.
  const [x, y, z] = [base, a, b].map((t) => new Set(t?.doneDays));
  const doneDays = [...new Set([...y, ...z])].filter((d) => (y.has(d) && z.has(d)) || !x.has(d)).sort();
  const rest = (t: Task) => ({ ...t, doneDays: [] });
  return { ...pick(base && rest(base), rest(a), rest(b)), doneDays };
}

/** Gộp phần `local` và `remote` cùng đổi từ `base`. Chưa từng đồng bộ thì base là null: giữ đủ hai bên, chỗ khác nhau theo tài khoản. */
export function mergeBackup(base: Backup | null, local: Backup, remote: Backup): Backup {
  const old = base && flat(base);
  const [a, b] = (base ? [local, remote] : [remote, local]).map(flat);
  const merged = whole(
    {
      shared: mergeFields(old?.shared, a.shared, b.shared, { bin: list }),
      books: mergeList(old?.books, a.books, b.books, (x, y, z) => ({ id: y.id, name: pick(x?.name, y.name, z.name), data: mergeBook(x?.data, y.data, z.data) })),
      tasks: mergeList(old?.tasks, a.tasks, b.tasks, mergeTask),
    },
    current(local.finance).id,
  );
  if (!merged.finance.bin) return merged;
  const live = liveIds(merged.finance, merged.tasks);
  return { ...merged, finance: { ...merged.finance, bin: merged.finance.bin.filter((r) => !live.has(r.id)) } };
}

const OLD_ID = 1_000_000_000_000;
/**
 * Bản cũ đánh số việc 1, 2, 3 trên từng máy nên hai máy trùng số. Đổi sang số tính từ nội dung: cùng một việc thì hai máy ra
 * cùng số. Việc thêm từ bản này đã có số riêng, xem `addTask`.
 */
export function withGlobalIds(backup: Backup): Backup {
  if (backup.tasks.every((t) => t.id >= OLD_ID)) return backup;
  const ids = new Map<number, number>();
  const used = new Set<number>();
  const tasks = backup.tasks.map((t) => {
    let id = t.id;
    for (let n = 0; id < OLD_ID || used.has(id); n++) id = OLD_ID + (hash([t.title, t.day, t.time, t.repeat, n].join('\n')) % (8000 * OLD_ID));
    used.add(id);
    ids.set(t.id, id);
    return { ...t, id };
  });
  const relink = (data: FinanceData): FinanceData => ({
    ...data,
    books: data.books?.map((b) => ({ ...b, data: relink(b.data) })),
    events: data.events?.map((e) => ({ ...e, plan: e.plan?.map((x) => ({ ...x, taskId: x.taskId === undefined ? undefined : ids.get(x.taskId) })) })),
  });
  return { finance: relink(backup.finance), tasks };
}
