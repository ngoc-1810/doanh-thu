import { addTransaction, applyRecurring, entriesOf, newId, parseSaved, throwAway, type Book, type FinanceData, type WalletId } from './model';

/** Mọi sổ, kể cả sổ đang mở, xếp theo tên để đổi sổ không làm dòng nhảy chỗ. */
export const booksOf = (data: FinanceData): Book[] =>
  [{ ...current(data), data }, ...(data.books ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'vi'));

/** Sổ đang mở. Dữ liệu từ bản cũ chưa có tên sổ. */
export const current = (data: FinanceData) => ({ id: data.bookId ?? 'main', name: data.bookName ?? 'Sổ chính' });

/** Số khoản đã ghi trong mọi sổ. */
export const countAll = (data: FinanceData) => booksOf(data).reduce((sum, b) => sum + entriesOf(b.data).length, 0);

/** Cài đặt chung của cả app, không theo sổ. */
export const SHARED = ['monthStart', 'weekStart', 'yearStart', 'hideMoney', 'defaultKind', 'rates', 'taskKinds', 'home', 'notify', 'bin', 'backupEvery'] as const;

/** Mở sổ khác: sổ đang mở cất vào `books`, sổ kia đưa ra ngoài. Cài đặt chung của app thì giữ nguyên. */
export function openBook(data: FinanceData, id: string, today: string): FinanceData {
  const target = data.books?.find((b) => b.id === id);
  if (!target) return data;
  const { books = [], bookId: _id, bookName: _name, bin: _bin, ...rest } = data;
  return {
    ...applyRecurring(target.data, today), // khoản lặp lại tới hạn trong lúc sổ đang cất
    ...Object.fromEntries(SHARED.map((key) => [key, data[key]])),
    bookId: target.id, bookName: target.name,
    books: [...books.filter((b) => b.id !== id), { ...current(data), data: rest }],
  };
}

/** Tạo sổ trống rồi mở luôn. */
export function addBook(data: FinanceData, name: string, today: string): FinanceData {
  const book = { id: newId(), name: checkName(data, name), data: parseSaved(null) };
  return openBook({ ...data, books: [...(data.books ?? []), book] }, book.id, today);
}

export function renameBook(data: FinanceData, id: string, name: string): FinanceData {
  const next = checkName(data, name, id);
  if (current(data).id === id) return { ...data, bookName: next };
  return { ...data, books: data.books?.map((b) => (b.id === id ? { ...b, name: next } : b)) };
}

/** Bỏ một sổ đang cất cùng mọi khoản trong đó vào Thùng rác. Sổ đang mở thì không xoá được. */
export function removeBook(data: FinanceData, id: string): FinanceData {
  const gone = (data.books ?? []).filter((b) => b.id === id);
  return throwAway({ ...data, books: data.books?.filter((b) => b.id !== id) }, ...gone.map((item) => ({ type: 'book' as const, item })));
}

/**
 * Chuyển tiền từ sổ đang mở sang sổ khác: một khoản ra ở sổ này, một khoản vào ở sổ kia.
 * Hai khoản không tính vào tổng thu chi, vì tiền chỉ đổi chỗ.
 */
export function moveToBook(
  data: FinanceData, id: string, { amount, from, to, date }: { amount: number; from: WalletId; to: WalletId; date: string },
): FinanceData {
  const target = data.books?.find((b) => b.id === id);
  if (!target) throw new Error('Hãy chọn sổ nhận tiền.');
  const common = { amount, date, unreported: true };
  const received = addTransaction(target.data, {
    ...common, kind: 'income', wallet: to, categoryId: 'thu-khac', note: `Nhận từ sổ ${current(data).name}`,
  });
  return {
    ...addTransaction(data, { ...common, kind: 'expense', wallet: from, categoryId: 'khac', note: `Chuyển sang sổ ${target.name}` }),
    books: data.books!.map((b) => (b.id === id ? { ...b, data: received } : b)),
  };
}

export function checkName(data: FinanceData, input: string, id?: string): string {
  const name = input.trim().normalize('NFC');
  if (!name) throw new Error('Hãy nhập tên sổ.');
  if (booksOf(data).some((b) => b.id !== id && b.name.toLowerCase() === name.toLowerCase())) throw new Error(`Sổ "${name}" đã có rồi.`);
  return name;
}
