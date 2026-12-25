// Mọi số tiền là VND, số nguyên.
export type WalletId = 'cash' | 'account';
export type TransactionKind = 'income' | 'expense';

export type Category = { id: string; name: string };

export type Transaction = {
  id: string;
  kind: TransactionKind;
  amount: number; // luôn > 0, chiều cộng/trừ nằm ở kind
  wallet: WalletId;
  categoryId: string | null; // null với khoản thu
  note: string;
  date: string; // YYYY-MM-DD theo giờ trên máy
};

export type FinanceData = {
  version: 1;
  openingBalances: Record<WalletId, number>;
  categories: Category[];
  transactions: Transaction[];
};

export const WALLETS: { id: WalletId; name: string }[] = [
  { id: 'cash', name: 'Tiền mặt' },
  { id: 'account', name: 'Tài khoản' },
];

// Đủ lớn cho tiền cá nhân, và cộng hàng nghìn khoản vẫn là số nguyên chính xác.
export const MAX_AMOUNT = 999_999_999_999;

export const EMPTY_DATA: FinanceData = {
  version: 1,
  openingBalances: { cash: 0, account: 0 },
  // Khoản nhỏ là nhãn chi tiêu (người dùng đã chọn), không phải ngân sách đặt trước.
  categories: [
    { id: 'sua', name: 'Sữa' },
    { id: 'the-thao', name: 'Thể thao' },
    { id: 'khac', name: 'Khác' },
  ],
  transactions: [],
};

/** Số dư từng ví = số dư ban đầu + tổng thu - tổng chi. Có thể âm nếu chi quá số đang có. */
export function walletBalances(data: FinanceData): Record<WalletId, number> {
  const balances = { ...data.openingBalances };
  for (const t of data.transactions) {
    balances[t.wallet] += t.kind === 'income' ? t.amount : -t.amount;
  }
  return balances;
}

export function totalBalance(data: FinanceData): number {
  const { cash, account } = walletBalances(data);
  return cash + account;
}

/** Tổng đã chi theo id khoản nhỏ. */
export function spentByCategory(transactions: Transaction[]): Record<string, number> {
  const spent: Record<string, number> = {};
  for (const t of transactions) {
    if (t.kind === 'expense' && t.categoryId) {
      spent[t.categoryId] = (spent[t.categoryId] ?? 0) + t.amount;
    }
  }
  return spent;
}

export function setOpeningBalances(
  data: FinanceData,
  openingBalances: Record<WalletId, number>,
): FinanceData {
  if (!isMoney(openingBalances.cash) || !isMoney(openingBalances.account)) {
    throw new Error('Số dư ban đầu phải là số nguyên từ 0 trở lên.');
  }
  return { ...data, openingBalances };
}

export function addTransaction(data: FinanceData, input: Omit<Transaction, 'id'>): FinanceData {
  if (!isMoney(input.amount) || input.amount === 0) {
    throw new Error('Số tiền phải là số nguyên lớn hơn 0.');
  }
  if (!isDate(input.date)) throw new Error('Ngày không hợp lệ.');
  if (input.kind === 'expense' && !data.categories.some((c) => c.id === input.categoryId)) {
    throw new Error('Hãy chọn khoản nhỏ cho khoản chi.');
  }
  const transaction: Transaction = {
    ...input,
    id: newId(),
    categoryId: input.kind === 'expense' ? input.categoryId : null,
    note: input.note.trim(),
  };
  return { ...data, transactions: [transaction, ...data.transactions] };
}

export function removeTransaction(data: FinanceData, id: string): FinanceData {
  return { ...data, transactions: data.transactions.filter((t) => t.id !== id) };
}

export function addCategory(data: FinanceData, rawName: string): FinanceData {
  const name = rawName.trim().normalize('NFC');
  if (!name) throw new Error('Hãy nhập tên khoản nhỏ.');
  if (data.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
    throw new Error(`Khoản "${name}" đã có rồi.`);
  }
  return { ...data, categories: [...data.categories, { id: newId(), name }] };
}

/** "1.500.000 đ" -> 1500000. Ô nhập chỉ giữ chữ số, tối đa 12 chữ số. */
export function parseVnd(text: string): number {
  return Number(text.replace(/\D/g, '').slice(0, 12));
}

export function formatVnd(amount: number): string {
  const digits = String(Math.abs(amount)).replace(/\B(?=(\d{3})+$)/g, '.');
  return `${amount < 0 ? '-' : ''}${digits} đ`;
}

export function toDateString(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Đọc dữ liệu đã lưu. Báo lỗi khi hỏng, để màn hình không ghi đè mất dữ liệu cũ. */
export function parseSaved(json: string | null): FinanceData {
  if (json === null) return EMPTY_DATA;
  const data = JSON.parse(json) as FinanceData;
  const valid =
    data?.version === 1 &&
    isMoney(data.openingBalances?.cash) &&
    isMoney(data.openingBalances?.account) &&
    Array.isArray(data.categories) &&
    data.categories.every((c) => typeof c?.id === 'string' && typeof c.name === 'string') &&
    Array.isArray(data.transactions) &&
    data.transactions.every(
      (t) =>
        typeof t?.id === 'string' &&
        isMoney(t.amount) &&
        isDate(t.date) &&
        (t.kind === 'income' || t.kind === 'expense') &&
        (t.wallet === 'cash' || t.wallet === 'account'),
    );
  if (!valid) throw new Error('Dữ liệu thu chi đã lưu không đọc được.');
  return data;
}

function isMoney(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_AMOUNT;
}

function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
