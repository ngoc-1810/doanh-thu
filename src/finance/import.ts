import { isDay } from '../schedule/model';
import { parseDecimal } from './currency';
import {
  CASH, describeEntry, MAX_AMOUNT, newId, rootOf, toPlain, type Bank, type Category, type FinanceData, type Transaction, type TransactionKind,
} from './model';

/** Kết quả đọc file, để xem trước rồi mới ghi vào sổ. */
export type Import = {
  transactions: Transaction[];
  categories: Category[]; // mục chưa có trong sổ
  banks: Bank[]; // ví chưa có trong sổ
  skipped: number; // dòng chuyển tiền, vay nợ, ngoại tệ, hoặc sai ngày, sai số tiền
  duplicates: number; // khoản đã có trong sổ
};

// Tên cột trong file của Money Lover, Sổ thu chi, app này và các app khác, viết không dấu.
const COLUMNS = {
  currency: ['currency', 'tien te', 'don vi tien te', 'loai tien', 'don vi'],
  date: ['ngay', 'date', 'thoi gian', 'time'],
  amount: ['so tien', 'amount'],
  type: ['loai', 'type', 'thu/chi', 'thu chi'],
  parent: ['muc lon', 'nhom cha', 'danh muc cha', 'parent category'],
  category: ['khoan', 'nhom', 'danh muc', 'hang muc', 'muc', 'category', 'categories'],
  wallet: ['vi', 'wallet', 'tai khoan', 'account'],
  note: ['ghi chu', 'note', 'noi dung', 'dien giai', 'mo ta', 'description', 'memo'],
  place: ['dia diem', 'location', 'place'],
  people: ['di voi', 'voi', 'with'],
};
type Column = keyof typeof COLUMNS;

/** Đọc file CSV (chữ) hoặc các dòng của file Excel, từ app khác hoặc chính app này. Không thấy cột ngày và số tiền thì báo lỗi. */
export function readImport(data: FinanceData, source: string | string[][]): Import {
  const rows = typeof source === 'string' ? parseCsv(source) : source;
  const start = rows.slice(0, 10).findIndex((r) => {
    const found = findColumns(r);
    return found.date !== undefined && found.amount !== undefined;
  });
  if (start < 0) throw new Error('Không thấy cột Ngày và Số tiền. Hãy chọn file .csv hoặc .xlsx.');
  const columns = findColumns(rows[start]);
  const body = rows.slice(start + 1).filter((r) => r.some((x) => x.trim()));
  const get = (row: string[], column: Column) => (columns[column] === undefined ? '' : (row[columns[column]] ?? '')).trim().replace(/^'(?=[=+\-@])/, '');

  // File kiểu Mỹ viết tháng trước: có dòng nào "12/25/2026" thì cả file đều vậy.
  const monthFirst = body.some((r) => Number(get(r, 'date').match(/^\d{1,2}[/.-](\d{1,2})[/.-]\d{4}/)?.[1]) > 12);
  const isNegative = (amount: string) => /^\D*[-−(]/.test(amount);
  const signed = body.some((r) => isNegative(get(r, 'amount')));

  const result: Import = { transactions: [], categories: [], banks: [], skipped: 0, duplicates: 0 };
  const same = (a: string, b: string) => toPlain(a) === toPlain(b);
  const findCategory = (name: string, income: boolean) =>
    [...data.categories, ...result.categories].find((x) => !x.deleted && !!x.income === income && same(x.name, name));
  const cut = (name: string) => name.normalize('NFC').slice(0, 30).trim();

  // So theo tên chứ không theo mã, vì mục hoặc ví của khoản cũ có thể đã xoá.
  const key = (t: Pick<Transaction, 'date' | 'kind' | 'amount' | 'note'>, title: string, wallet: string) =>
    JSON.stringify([t.date, t.kind, t.amount, toPlain(cut(title)), toPlain(cut(wallet)), oneLine(t.note)]);
  const existing = new Map<string, number>();
  for (const t of data.transactions) {
    const { title, wallet } = describeEntry(data, t);
    existing.set(key(t, title, wallet), (existing.get(key(t, title, wallet)) ?? 0) + 1);
  }

  for (const row of body) {
    const date = readDate(get(row, 'date'), monthFirst);
    const amount = Math.round(parseDecimal(get(row, 'amount')));
    const name = cut(get(row, 'category'));
    const currency = toPlain(get(row, 'currency'));
    const kind = readKind(toPlain(get(row, 'type'))) ??
      (isNegative(get(row, 'amount')) ? 'expense' : signed || (name && findCategory(name, true) && !findCategory(name, false)) ? 'income' : 'expense');
    if (!date || !(amount > 0 && amount <= MAX_AMOUNT) || kind === 'other' || !['', 'vnd', 'd', '₫', 'dong'].includes(currency)) {
      result.skipped++;
      continue;
    }

    const note = oneLine(get(row, 'note'));
    const walletName = cut(get(row, 'wallet'));
    const inCash = !walletName || ['tien mat', 'cash'].includes(toPlain(walletName));
    // Trừ dần, để hai khoản giống hệt nhau trong file vẫn đủ hai, còn nhập lại file cũ thì không ghi trùng.
    const other = data.categories.find((x) => x.id === 'khac')?.name ?? '';
    const seen = key({ date, kind, amount, note }, name || (kind === 'income' ? 'Khoản thu' : other), inCash ? 'Tiền mặt' : walletName);
    const left = existing.get(seen) ?? 0;
    if (left > 0) {
      existing.set(seen, left - 1);
      result.duplicates++;
      continue;
    }

    const income = kind === 'income';
    let categoryId: string | null = income ? null : 'khac';
    if (name) {
      let category = findCategory(name, income);
      if (!category) {
        const parentName = cut(get(row, 'parent'));
        let parent = parentName ? findCategory(parentName, income) : undefined;
        if (parentName && !parent && !same(parentName, name)) {
          parent = { id: newId(), name: parentName, ...(income && { income }) };
          result.categories.push(parent);
        }
        const isRoot = parent && rootOf([...data.categories, ...result.categories], parent.id) === parent.id;
        category = { id: newId(), name, ...(income && { income }), ...(isRoot && { parent: parent!.id }) };
        result.categories.push(category);
      }
      categoryId = category.id;
    }
    let wallet = CASH;
    if (!inCash) {
      let bank = [...data.banks, ...result.banks].find((b) => !b.deleted && same(b.name, walletName));
      if (!bank) {
        bank = { id: newId(), name: walletName };
        result.banks.push(bank);
      }
      wallet = bank.id;
    }

    const [place, people] = [get(row, 'place').slice(0, 100), get(row, 'people').slice(0, 60)];
    result.transactions.push({ id: newId(), kind, amount, wallet, categoryId, note, date, ...(place && { place }), ...(people && { people }) });
  }
  return result;
}

export function applyImport(data: FinanceData, { transactions, categories, banks }: Import): FinanceData {
  return {
    ...data,
    transactions: [...transactions, ...data.transactions],
    categories: [...data.categories, ...categories],
    banks: [...data.banks, ...banks],
    openingBalances: { ...data.openingBalances, ...Object.fromEntries(banks.map((b) => [b.id, 0])) },
  };
}

/** Bỏ các khoản vừa nhập. Mục và ví nhập kèm thì ẩn đi, vì có thể đã có khoản khác dùng tới. */
export function undoImport(data: FinanceData, { transactions, categories, banks }: Import): FinanceData {
  const ids = new Set([...transactions, ...categories, ...banks].map((x) => x.id));
  const hide = <T extends { id: string; deleted?: boolean }>(list: T[]) => list.map((x) => (ids.has(x.id) ? { ...x, deleted: true } : x));
  return {
    ...data,
    transactions: data.transactions.filter((t) => !ids.has(t.id)),
    categories: hide(data.categories),
    banks: hide(data.banks),
  };
}

const oneLine = (note: string) => note.replace(/\s+/g, ' ').trim().slice(0, 100);

function findColumns(header: string[]): Partial<Record<Column, number>> {
  const names = header.map((h) => toPlain(h).trim());
  const found: Partial<Record<Column, number>> = {};
  for (const column of Object.keys(COLUMNS) as Column[]) {
    const index = names.findIndex(
      (name, i) => !Object.values(found).includes(i) && COLUMNS[column].some((x) => name === x || name.startsWith(`${x} `)),
    );
    if (index >= 0) found[column] = index;
  }
  return found;
}

/** Không có cột loại thì undefined; chuyển tiền, vay nợ thì 'other'. */
function readKind(type: string): TransactionKind | 'other' | undefined {
  if (!type) return undefined;
  if (/^(thu( nhap)?|tien thu|khoan thu|income)$/.test(type)) return 'income';
  return /^(chi( tieu| phi)?|tien chi|khoan chi|expenses?)$/.test(type) ? 'expense' : 'other';
}

/** 25/12/2026, 2026-12-25, có hoặc không kèm giờ, hoặc số ngày trong file Excel như 46381. */
function readDate(text: string, monthFirst: boolean): string | null {
  if (/^[1-9]\d{4}$/.test(text)) return new Date(Date.UTC(1899, 11, 30) + Number(text) * 86_400_000).toISOString().slice(0, 10);
  const iso = text.match(/^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})(?!\d)/);
  const other = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?!\d)/);
  const [year, month, day] = iso ? iso.slice(1) : other ? [other[3], other[monthFirst ? 1 : 2], other[monthFirst ? 2 : 1]] : [];
  const date = year && `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  return date && isDay(date) ? date : null;
}

/** Ô có thể nằm trong ngoặc kép, chứa dấu ngăn cột và xuống dòng. Dấu ngăn cột là dấu gặp nhiều nhất trong 10 dòng đầu. */
function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const top = clean.split('\n', 10).join('\n').replace(/"[^"]*"/g, ''); // dấu phẩy trong ô không phải dấu ngăn cột
  const [separator] = [',', ';', '\t'].sort((a, b) => top.split(b).length - top.split(a).length);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const endRow = () => {
    rows.push([...row, cell]);
    row = [];
    cell = '';
  };
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (clean[i + 1] === '"') cell += clean[++i];
      else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === separator) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') endRow();
    else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) endRow();
  return rows;
}
