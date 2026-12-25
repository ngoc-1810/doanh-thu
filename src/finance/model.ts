// Mọi số tiền là VND, số nguyên.
export type WalletId = string; // CASH hoặc id của một ngân hàng
export type TransactionKind = 'income' | 'expense';

export type Bank = { id: WalletId; name: string };

// icon và color không có ở khoản lưu từ bản cũ; category-look.ts chọn giúp.
// budget là số tiền định chi mỗi tháng; không có hoặc bằng 0 là chưa đặt.
export type Category = { id: string; name: string; icon?: string; color?: string; budget?: number };

export type Transaction = {
  id: string;
  kind: TransactionKind;
  amount: number; // luôn > 0, chiều cộng/trừ nằm ở kind
  wallet: WalletId;
  categoryId: string | null; // null với khoản thu
  note: string;
  date: string; // YYYY-MM-DD theo giờ trên máy
};

/** Chuyển tiền giữa hai ví. Để riêng khỏi transactions vì không phải thu hay chi. */
export type Transfer = {
  id: string;
  from: WalletId;
  to: WalletId;
  amount: number;
  note: string;
  date: string;
};

export type FinanceData = {
  version: 2;
  banks: Bank[];
  openingBalances: Record<WalletId, number>;
  categories: Category[];
  transactions: Transaction[];
  transfers: Transfer[];
};

export const CASH = 'cash';

// Đủ lớn cho tiền cá nhân, và cộng hàng nghìn khoản vẫn là số nguyên chính xác.
export const MAX_AMOUNT = 999_999_999_999;

export const EMPTY_DATA: FinanceData = {
  version: 2,
  // 'account' là ví Tài khoản của bản 1, giữ id để khoản cũ vẫn thuộc đúng ví.
  banks: [{ id: 'account', name: 'Tài khoản' }],
  openingBalances: { cash: 0, account: 0 },
  // Khoản nhỏ là nhãn chi tiêu; ngân sách tháng là phần đặt thêm, không bắt buộc.
  categories: [
    { id: 'sua', name: 'Sữa' },
    { id: 'the-thao', name: 'Thể thao' },
    { id: 'khac', name: 'Khác' },
  ],
  transactions: [],
  transfers: [],
};

export function walletsOf(data: FinanceData): Bank[] {
  return [{ id: CASH, name: 'Tiền mặt' }, ...data.banks];
}

/** Số dư từng ví = số dư ban đầu + tổng thu - tổng chi + tiền chuyển đến - tiền chuyển đi. Có thể âm nếu chi quá số đang có. */
export function walletBalances(data: FinanceData): Record<WalletId, number> {
  const balances = { ...data.openingBalances };
  for (const t of data.transactions) {
    balances[t.wallet] += t.kind === 'income' ? t.amount : -t.amount;
  }
  for (const t of data.transfers) {
    balances[t.from] -= t.amount;
    balances[t.to] += t.amount;
  }
  return balances;
}

export function totalBalance(data: FinanceData): number {
  return Object.values(walletBalances(data)).reduce((sum, balance) => sum + balance, 0);
}

/** Lưu tên ngân hàng và số dư ban đầu của mọi ví. Ngân hàng đang có không được bỏ. */
export function setWallets(
  data: FinanceData,
  banks: Bank[],
  openingBalances: Record<WalletId, number>,
): FinanceData {
  const next = {
    ...data,
    banks: banks.map((b) => ({ id: b.id, name: b.name.trim().normalize('NFC') })),
    openingBalances,
  };
  if (data.banks.some((old) => !banks.some((b) => b.id === old.id))) {
    throw new Error('Không thể bỏ ngân hàng đang có.');
  }
  const wallets = walletsOf(next);
  if (wallets.some((w) => !w.name)) throw new Error('Hãy nhập tên ngân hàng.');
  if (new Set(wallets.map((w) => w.name.toLowerCase())).size < wallets.length) {
    throw new Error('Tên ngân hàng bị trùng.');
  }
  if (wallets.some((w) => !isMoney(openingBalances[w.id]))) {
    throw new Error('Số dư ban đầu phải là số nguyên từ 0 trở lên.');
  }
  return next;
}

type NewTransaction = Omit<Transaction, 'id'>;
type NewTransfer = Omit<Transfer, 'id'>;

export function addTransaction(data: FinanceData, input: NewTransaction, id = newId()): FinanceData {
  checkEntry(input);
  if (!hasWallet(data, input.wallet)) throw new Error('Hãy chọn ví.');
  if (input.kind === 'expense' && !data.categories.some((c) => c.id === input.categoryId)) {
    throw new Error('Hãy chọn khoản nhỏ cho khoản chi.');
  }
  const transaction: Transaction = {
    ...input,
    id,
    categoryId: input.kind === 'expense' ? input.categoryId : null,
    note: input.note.trim(),
  };
  return { ...data, transactions: [transaction, ...data.transactions] };
}

export function addTransfer(data: FinanceData, input: NewTransfer, id = newId()): FinanceData {
  checkEntry(input);
  if (!hasWallet(data, input.from) || !hasWallet(data, input.to) || input.from === input.to) {
    throw new Error('Hãy chọn ví nhận khác ví chuyển.');
  }
  const transfer: Transfer = { ...input, id, note: input.note.trim() };
  return { ...data, transfers: [transfer, ...data.transfers] };
}

/** Mọi khoản đã ghi, ngày mới nhất trước; cùng ngày thì khoản ghi sau đứng trước. */
export function entriesOf(data: FinanceData): (Transaction | Transfer)[] {
  // id bắt đầu bằng thời điểm ghi, nên so theo chữ là so theo thời gian.
  const key = (t: Transaction | Transfer) => `${t.date} ${t.id}`;
  return [...data.transactions, ...data.transfers].sort((a, b) => (key(a) < key(b) ? 1 : -1));
}

export function removeEntry(data: FinanceData, id: string): FinanceData {
  return {
    ...data,
    transactions: data.transactions.filter((t) => t.id !== id),
    transfers: data.transfers.filter((t) => t.id !== id),
  };
}

/** Tên khoản và ví, dùng khi hiện danh sách và khi tìm. */
export function describeEntry(data: FinanceData, t: Transaction | Transfer) {
  const walletName = (id: WalletId) => walletsOf(data).find((w) => w.id === id)?.name ?? '';
  if ('from' in t) return { title: 'Chuyển tiền', wallet: `${walletName(t.from)} → ${walletName(t.to)}` };
  const category = data.categories.find((c) => c.id === t.categoryId);
  return {
    title: t.kind === 'income' ? 'Khoản thu' : (category?.name ?? 'Khoản chi'),
    wallet: walletName(t.wallet),
  };
}

/** Tìm theo tên khoản, ví, ghi chú, ngày hoặc số tiền; gõ không dấu cũng ra. */
export function searchEntries(data: FinanceData, query: string): (Transaction | Transfer)[] {
  const plain = (text: string) =>
    text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd');
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return entriesOf(data).filter((t) => {
    const { title, wallet } = describeEntry(data, t);
    const text = plain([title, wallet, t.note, formatDate(t.date), t.amount, formatVnd(t.amount)].join(' '));
    return words.every((word) => text.includes(word));
  });
}

/** Lưu một khoản nhỏ: id đã có thì sửa, chưa có thì thêm vào cuối. */
export function saveCategory(data: FinanceData, input: Category): FinanceData {
  const category = { ...input, name: input.name.trim().normalize('NFC') };
  if (!category.name) throw new Error('Hãy nhập tên khoản nhỏ.');
  if (!isMoney(category.budget ?? 0)) throw new Error('Ngân sách phải là số nguyên từ 0 trở lên.');
  const same = (c: Category) => c.name.toLowerCase() === category.name.toLowerCase();
  if (data.categories.some((c) => c.id !== category.id && same(c))) {
    throw new Error(`Khoản "${category.name}" đã có rồi.`);
  }
  const categories = data.categories.some((c) => c.id === category.id)
    ? data.categories.map((c) => (c.id === category.id ? category : c))
    : [...data.categories, category];
  return { ...data, categories };
}

/** "1.500.000 đ" -> 1500000. Ô nhập chỉ giữ chữ số, tối đa 12 chữ số. */
export function parseVnd(text: string): number {
  return Number(text.replace(/\D/g, '').slice(0, 12));
}

export function formatVnd(amount: number): string {
  const digits = String(Math.abs(amount)).replace(/\B(?=(\d{3})+$)/g, '.');
  return `${amount < 0 ? '-' : ''}${digits} đ`;
}

/** 2026-12-25 -> 25/12/2026 */
export const formatDate = (date: string) => date.split('-').reverse().join('/');

export function toDateString(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Đọc dữ liệu đã lưu. Báo lỗi khi hỏng, để màn hình không ghi đè mất dữ liệu cũ. */
export function parseSaved(json: string | null): FinanceData {
  if (json === null) return EMPTY_DATA;
  const saved = JSON.parse(json);
  const data: FinanceData =
    saved?.version === 1
      ? { ...saved, version: 2, banks: EMPTY_DATA.banks, transfers: [] }
      : saved;
  const valid =
    data?.version === 2 &&
    [data.banks, data.categories].every(
      (list) =>
        Array.isArray(list) &&
        list.every((x) => typeof x?.id === 'string' && typeof x.name === 'string'),
    ) &&
    walletsOf(data).every((w) => hasWallet(data, w.id)) &&
    [data.transactions, data.transfers].every(
      (list) =>
        Array.isArray(list) &&
        list.every((t) => typeof t?.id === 'string' && isMoney(t.amount) && isDate(t.date)),
    ) &&
    data.transactions.every(
      (t) => (t.kind === 'income' || t.kind === 'expense') && hasWallet(data, t.wallet),
    ) &&
    data.transfers.every((t) => hasWallet(data, t.from) && hasWallet(data, t.to));
  if (!valid) throw new Error('Dữ liệu thu chi đã lưu không đọc được.');
  return data;
}

function checkEntry(input: { amount: number; date: string }) {
  if (!isMoney(input.amount) || input.amount === 0) {
    throw new Error('Số tiền phải là số nguyên lớn hơn 0.');
  }
  if (!isDate(input.date)) throw new Error('Ngày không hợp lệ.');
}

function hasWallet(data: FinanceData, id: WalletId): boolean {
  return isMoney(data.openingBalances?.[id]);
}

function isMoney(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_AMOUNT;
}

function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
