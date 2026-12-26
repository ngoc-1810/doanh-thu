import type { Task } from '../schedule/model';

// Mọi số tiền là VND, số nguyên.
export type WalletId = string; // CASH hoặc id của một ngân hàng
export type TransactionKind = 'income' | 'expense';

// goal là số tiền muốn để dành trong ví này; không có hoặc bằng 0 là chưa đặt.
// goalDate là ngày muốn đạt mục tiêu.
// excluded: không cộng vào tổng tiền, ví dụ quỹ giữ hộ.
// limit: có là thẻ tín dụng, số dư âm là đang nợ thẻ. payDay là ngày trả nợ, closeDay là ngày chốt sao kê hằng tháng, 1 đến 31.
// deleted: đã xoá, chỉ giữ lại để khoản cũ còn tên ví.
export type Bank = {
  id: WalletId; name: string; goal?: number; goalDate?: string; limit?: number; payDay?: number; closeDay?: number; excluded?: boolean; deleted?: boolean;
};

// icon và color không có ở khoản lưu từ bản cũ; category-look.ts chọn giúp.
// budget là số tiền định chi mỗi tháng, weekBudget là mỗi tuần; không có hoặc bằng 0 là chưa đặt.
// deleted: đã xoá, chỉ giữ lại để khoản cũ còn tên và biểu tượng.
export type Category = {
  id: string; name: string; icon?: string; color?: string; budget?: number; weekBudget?: number; deleted?: boolean;
  income?: boolean; // mục của khoản thu, ví dụ Lương
  parent?: string; // mục lớn chứa mục này, chỉ một cấp; đọc qua rootOf vì mục lớn có thể đã bị xoá
};

export type Transaction = {
  id: string;
  kind: TransactionKind;
  amount: number; // luôn > 0, chiều cộng/trừ nằm ở kind
  wallet: WalletId;
  categoryId: string | null; // khoản thu có thể để null
  note: string;
  date: string; // YYYY-MM-DD theo giờ trên máy
  eventId?: string; // chuyến đi hoặc sự kiện, không bắt buộc
  unreported?: boolean; // vẫn đổi số dư ví, nhưng không cộng vào tổng thu chi và ngân sách, ví dụ mua hộ
  photo?: string; // mã ảnh hoá đơn, xem photo.ts
  photoMore?: string[]; // các phần sau của hoá đơn dài
  place?: string; // địa điểm, chữ tự gõ hoặc địa chỉ lấy từ vị trí
  people?: string; // đi với ai
};

/** Chuyến đi hoặc sự kiện để gom các khoản thu chi. ended: đã kết thúc, không hiện khi ghi khoản mới. */
/** Chuyến đi hoặc sự kiện. quiet: không báo vào các ngày đi. */
export type Event = { id: string; name: string; ended?: boolean; people?: number; quiet?: boolean; plan?: PlanItem[]; packing?: PackItem[]; shares?: Share[] };
/** Một món đồ cần mang. */
export type PackItem = { id: string; name: string; done?: boolean };
/** Một người trong nhóm và số tiền người đó đã trả giúp cả nhóm. Để riêng, không tính vào thu chi. */
export type Share = { id: string; name: string; paid: number };
export const PLAN_TYPES = ['go', 'sleep', 'eat', 'play', 'other'] as const;
export type PlanType = (typeof PLAN_TYPES)[number];
// Một chỗ trong kế hoạch chuyến đi. place là địa chỉ hoặc link bản đồ, để trống được. cost là dự tính của cả nhóm,
// có each thì là giá mỗi người; không tính vào thu chi. taskId là việc nhắc đã thêm bên Lịch.
export type PlanItem = {
  id: string; type: PlanType; name: string; place: string; date: string; time: string; cost: number; each?: boolean; taskId?: number;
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

// Cho vay, đi vay, thu lại tiền cho vay, trả tiền đã vay.
export type DebtType = 'lend' | 'borrow' | 'collect' | 'repay';

/** Một lần vay hoặc trả. Để riêng vì đổi số dư ví nhưng không phải thu hay chi. */
export type Debt = {
  id: string;
  type: DebtType;
  person: string;
  amount: number;
  wallet: WalletId;
  note: string;
  date: string;
  due?: string; // ngày hẹn trả, chỉ có ở cho vay và đi vay
};

export type Entry = Transaction | Transfer | Debt;

export type Every = 'week' | 'month' | 'year';

/** Khoản tự ghi mỗi tuần, tháng hoặc năm. */
export type Recurring = Omit<Transaction, 'date' | 'eventId' | 'photo' | 'photoMore' | 'place' | 'people'> & {
  every?: Every; // không có ở dữ liệu lưu từ bản cũ, nghĩa là mỗi tháng
  day: number; // ngày trong tháng muốn ghi; tháng ngắn hơn thì ghi ngày cuối tháng
  next: string; // lần ghi tới, YYYY-MM-DD
  bill?: boolean; // hoá đơn: tới hạn thì nhắc để nhập số tiền thật, không tự ghi
};

/** Món cần mua; `done` là đã mua nhưng chưa ghi thành khoản chi. */
export type ShopItem = { id: string; name: string; price?: number; done?: boolean };

/** Một sổ đang cất. Các cài đặt chung của app trong `data` không dùng tới, lấy theo sổ đang mở. */
export type Book = { id: string; name: string; data: FinanceData };

/** Nhóm việc trong Lịch, dùng chung cho mọi sổ. */
export type TaskKind = { id: string; name: string; color: string };

type Thrown =
  | { type: 'task'; item: Task }
  | { type: 'kind'; item: TaskKind }
  | { type: 'book'; item: Book }
  | { type: 'event'; item: Event; links?: string[] } // links: các khoản từng gắn với chuyến
  | { type: 'plan'; item: PlanItem; eventId: string }
  | { type: 'pack'; item: PackItem; eventId: string }
  | { type: 'recurring'; item: Recurring }
  | { type: 'shop'; item: ShopItem }
  | { type: 'category'; item: Category }
  | { type: 'wallet'; item: Bank };

/** Một thứ đã xoá đang nằm trong Thùng rác. bookId không có là của chung cả app. */
export type Removed = Thrown & { id: string; at: string; bookId?: string };

export type NotifyKind = 'week' | 'month' | 'due';

export type FinanceData = {
  version: 2;
  banks: Bank[];
  openingBalances: Record<WalletId, number>;
  categories: Category[];
  transactions: Transaction[];
  transfers: Transfer[];
  // Không có ở dữ liệu lưu từ bản cũ.
  debts?: Debt[];
  recurring?: Recurring[];
  events?: Event[];
  shopping?: ShopItem[];
  trash?: (Entry & { deletedAt?: string })[]; // khoản đã xoá, mới nhất trước, tự bỏ sau 30 ngày (trash.ts)
  bin?: Removed[]; // các thứ khác đã xoá, chung cho mọi sổ, mới nhất trước
  backupEvery?: number; // cách mấy ngày thì sao lưu lên tài khoản: 1, 3, 7; không có là ngay khi có thay đổi
  budget?: number; // ngân sách cả tháng cho mọi khoản chi; không có hoặc bằng 0 là chưa đặt
  weekBudget?: number; // như trên, cho mỗi tuần
  bookId?: string; // sổ đang mở; không có là Sổ chính
  bookName?: string;
  books?: Book[]; // các sổ khác
  monthStart?: number; // ngày bắt đầu tháng, 1 đến 28; không có là 1
  yearStart?: number; // tháng đầu năm, 1 đến 12; không có là 1
  defaultKind?: TransactionKind; // loại mở sẵn khi ghi khoản; không có là chi
  rates?: Record<string, number>; // tỷ giá nhập lần trước, 1 đơn vị ngoại tệ bằng bao nhiêu đồng
  notify?: Partial<Record<NotifyKind, string>>; // giờ gửi thông báo "20:00", 'off' là tắt; không có là giờ mặc định
  weekStart?: number; // thứ bắt đầu tuần: 0 là chủ nhật; không có là 1, thứ hai
  taskKinds?: TaskKind[]; // nhóm việc trong Lịch; không có là các nhóm có sẵn
  home?: { id: string; hidden?: boolean }[]; // thứ tự và mục ẩn ở Trang chủ, xem home.ts
  hideMoney?: boolean; // che số tiền ở Trang chủ, Thu chi và thông báo
  travelId?: string; // chuyến đi đang bật: khoản mới tự gắn vào chuyến này
  hasPresets?: boolean; // đã thêm các khoản nhỏ có sẵn, không thêm lại nữa
  hasIncomePresets?: boolean; // như trên, với mục thu
};

export const CASH = 'cash';
export const MAX_MONTH_START = 28; // tháng nào cũng có ngày này

// Đủ lớn cho tiền cá nhân, và cộng hàng nghìn khoản vẫn là số nguyên chính xác.
export const MAX_AMOUNT = 999_999_999_999;

const PRESETS: Category[] = [
  { id: 'an-uong', name: 'Ăn uống', icon: 'silverware-fork-knife', color: '#A65A00' },
  { id: 'do-dung', name: 'Đồ dùng hằng ngày', icon: 'spray-bottle', color: '#1E7A3C' },
  { id: 'quan-ao', name: 'Quần áo', icon: 'tshirt-crew', color: '#1B6CB0' },
  { id: 'my-pham', name: 'Mỹ phẩm', icon: 'lipstick', color: '#B0306A' },
  { id: 'giao-luu', name: 'Phí giao lưu', icon: 'glass-cocktail', color: '#6A4BB0' },
  { id: 'y-te', name: 'Y tế', icon: 'pill', color: '#1E7A3C' },
  { id: 'giao-duc', name: 'Giáo dục', icon: 'school', color: '#A8432F' },
  { id: 'dien-nuoc', name: 'Tiền điện nước', icon: 'water', color: '#1B6CB0' },
  { id: 'di-lai', name: 'Đi lại', icon: 'bus', color: '#A65A00' },
  { id: 'lien-lac', name: 'Phí liên lạc', icon: 'phone', color: '#4F6470' },
  { id: 'tien-nha', name: 'Tiền nhà', icon: 'home', color: '#A8432F' },
];

const INCOME_PRESETS: Category[] = [
  { id: 'luong', name: 'Lương', icon: 'briefcase', color: '#1E7A3C', income: true },
  { id: 'thuong', name: 'Thưởng', icon: 'trophy', color: '#A65A00', income: true },
  { id: 'ban-hang', name: 'Bán hàng', icon: 'store', color: '#1B6CB0', income: true },
  { id: 'duoc-tang', name: 'Được tặng', icon: 'gift', color: '#B0306A', income: true },
  { id: 'tien-lai', name: 'Tiền lãi', icon: 'percent', color: '#6A4BB0', income: true },
  { id: 'thu-khac', name: 'Thu khác', icon: 'shape', color: '#4F6470', income: true },
];

export const EMPTY_DATA: FinanceData = {
  version: 2,
  // 'account' là ví Tài khoản của bản 1, giữ id để khoản cũ vẫn thuộc đúng ví.
  banks: [{ id: 'account', name: 'Tài khoản' }],
  openingBalances: { cash: 0, account: 0 },
  // Khoản nhỏ là nhãn chi tiêu; ngân sách tháng là phần đặt thêm, không bắt buộc.
  categories: [
    { id: 'sua', name: 'Sữa' },
    { id: 'the-thao', name: 'Thể thao' },
    ...PRESETS,
    { id: 'khac', name: 'Khác' },
    ...INCOME_PRESETS,
  ],
  transactions: [],
  transfers: [],
  hasPresets: true,
  hasIncomePresets: true,
};

/** Mọi ví, kể cả ví đã xoá. */
export function allWallets(data: FinanceData): Bank[] {
  return [{ id: CASH, name: 'Tiền mặt' }, ...data.banks];
}

/** Các ví đang dùng. Ví đã xoá mà lại có tiền, vì sửa hay xoá khoản cũ, thì hiện lại để không giấu tiền. */
export function walletsOf(data: FinanceData): Bank[] {
  const balances = walletBalances(data);
  return allWallets(data).filter((w) => !w.deleted || balances[w.id] !== 0);
}

/** Số dư từng ví = số dư ban đầu + tổng thu - tổng chi + tiền chuyển đến - tiền chuyển đi, cộng trừ vay nợ. Có thể âm nếu chi quá số đang có. */
export function walletBalances(data: FinanceData): Record<WalletId, number> {
  const balances = { ...data.openingBalances };
  for (const t of data.transactions) {
    balances[t.wallet] += t.kind === 'income' ? t.amount : -t.amount;
  }
  for (const t of data.transfers) {
    balances[t.from] -= t.amount;
    balances[t.to] += t.amount;
  }
  for (const t of data.debts ?? []) {
    balances[t.wallet] += moneyIn(t.type) ? t.amount : -t.amount;
  }
  return balances;
}

export const moneyIn = (type: DebtType) => type === 'borrow' || type === 'collect';

export type PersonDebt = { person: string; owed: number; due?: string };

/**
 * Mỗi người còn nợ bao nhiêu: dương là họ nợ mình, âm là mình nợ họ. Người có khoản mới nhất đứng trước.
 * due là ngày hẹn của lần vay gần nhất có hẹn, tính từ lần trả hết trước đó. Bỏ người đã trả xong.
 */
export function debtsByPerson(data: Pick<FinanceData, 'debts'>): PersonDebt[] {
  // Sửa một khoản thì khoản đó nhảy lên đầu danh sách, nên phải xếp lại theo ngày rồi theo lúc ghi (phần đầu của id).
  const key = (t: Debt) => `${t.date} ${t.id.split('-')[0]}`;
  const oldestFirst = [...(data.debts ?? [])].reverse().sort((a, b) => (key(a) === key(b) ? 0 : key(a) < key(b) ? -1 : 1));
  const people = new Map<string, PersonDebt>();
  for (const t of oldestFirst) {
    const name = t.person.toLowerCase();
    const before = people.get(name);
    const owed = (before?.owed ?? 0) + (moneyIn(t.type) ? -t.amount : t.amount);
    const settled = owed * (before?.owed ?? 0) <= 0; // về 0 hoặc đổi chiều nợ thì ngày hẹn cũ hết hiệu lực
    people.delete(name); // để người này xuống cuối, tức là mới nhất
    people.set(name, { person: t.person, owed, due: t.due ?? (settled ? undefined : before?.due) });
  }
  return [...people.values()].reverse().filter((p) => p.owed !== 0);
}

/** Lời nhắc trả nợ để gửi cho người đang nợ mình. */
export const debtText = ({ person, owed, due }: PersonDebt) =>
  `Chào ${person}, mình nhắc nhẹ khoản ${formatVnd(owed)} bạn đang mượn${due ? `, hẹn trả ngày ${formatDate(due)}` : ''}. Khi nào tiện bạn gửi lại giúp mình nhé.`;

/**
 * Thẻ tín dụng đang nợ và ngày phải trả gần nhất, tính từ `today`. Tháng ngắn thì lấy ngày cuối tháng.
 * Thẻ có ngày chốt sao kê thì chỉ đòi phần nợ tới ngày chốt, trừ tiền đã trả từ hôm đó; kỳ này trả đủ rồi thì tính kỳ sau.
 */
export function cardDues(data: FinanceData, today: string): { id: WalletId; name: string; owed: number; date: string }[] {
  const balances = walletBalances(data);
  const [year, month] = today.split('-').map(Number);
  const inMonth = (m: number, day: number) => toDateString(new Date(year, m, Math.min(day, new Date(year, m + 1, 0).getDate())));
  return walletsOf(data).flatMap(({ id, name, limit, payDay, closeDay }) => {
    if (!limit || !payDay || balances[id] >= 0) return [];
    for (let m = inMonth(month - 1, payDay) >= today ? month - 1 : month; ; m++) {
      const date = inMonth(m, payDay);
      const closed = closeDay && (inMonth(m, closeDay) < date ? inMonth(m, closeDay) : inMonth(m - 1, closeDay));
      if (!closed || closed >= today) return [{ id, name, owed: -balances[id], date }];
      const old = upTo(data, closed);
      const spent = entriesOf(data).reduce((sum, t) => (t.date > closed ? sum + Math.max(0, -changeOf(t, id)) : sum), 0);
      const paid = balances[id] - walletBalances(old)[id] + spent;
      const owed = -walletBalances(old)[id] - paid;
      if (owed > 0) return [{ id, name, owed, date }];
    }
  });
}

/** Khoản này làm ví tăng hay giảm bao nhiêu. */
function changeOf(t: Entry, wallet: WalletId): number {
  if ('from' in t) return (t.to === wallet ? t.amount : 0) - (t.from === wallet ? t.amount : 0);
  if (t.wallet !== wallet) return 0;
  return ('person' in t ? moneyIn(t.type) : t.kind === 'income') ? t.amount : -t.amount;
}

/** Sổ khi chỉ tính các khoản tới hết ngày `date`. */
function upTo(data: FinanceData, date: string): FinanceData {
  const until = <T extends Entry>(list: T[]) => list.filter((t) => t.date <= date);
  return { ...data, transactions: until(data.transactions), transfers: until(data.transfers), debts: until(data.debts ?? []) };
}

export function totalBalance(data: FinanceData): number {
  const excluded = new Set(data.banks.filter((b) => b.excluded).map((b) => b.id));
  return Object.entries(walletBalances(data)).reduce((sum, [id, balance]) => (excluded.has(id) ? sum : sum + balance), 0);
}

/** Tổng tiền vào cuối ngày `date`, không tính các khoản ghi sau ngày đó. */
export function balanceAt(data: FinanceData, date: string): number {
  return totalBalance(upTo(data, date));
}

/** Lưu tên ngân hàng và số dư ban đầu của mọi ví. Ngân hàng đang có không được bỏ. */
export function setWallets(
  data: FinanceData,
  banks: Bank[],
  openingBalances: Record<WalletId, number>,
): FinanceData {
  const next = {
    ...data,
    banks: banks.map((b) => ({ ...b, name: b.name.trim().normalize('NFC') })),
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
  if (banks.some((b) => !isMoney(b.goal ?? 0))) {
    throw new Error('Mục tiêu phải là số nguyên từ 0 trở lên.');
  }
  if (banks.some((b) => b.goalDate !== undefined && !isDate(b.goalDate))) throw new Error('Hạn của mục tiêu không hợp lệ.');
  if (banks.some((b) => !isValidCard(b))) throw new Error('Hãy nhập hạn mức của thẻ tín dụng.');
  // Thẻ tín dụng thì số dư ban đầu âm là số đang nợ.
  if (wallets.some((w) => !isMoney(w.limit ? Math.abs(openingBalances[w.id]) : openingBalances[w.id]))) {
    throw new Error('Số dư ban đầu phải là số nguyên từ 0 trở lên.');
  }
  const gone = next.banks.filter((b) => b.deleted && data.banks.some((old) => old.id === b.id && !old.deleted));
  return throwAway(next, ...gone.map((item) => ({ type: 'wallet' as const, item })));
}

/** Mỗi tháng cần để dành bao nhiêu để kịp hạn, làm tròn lên nghìn đồng. Đã đủ tiền hoặc quá hạn thì null. */
export function savingPerMonth({ goal = 0, goalDate }: Bank, saved: number, today: string): number | null {
  if (!goalDate || goalDate <= today || saved >= goal) return null;
  const months = (day: string) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7));
  return Math.ceil((goal - saved) / Math.max(1, months(goalDate) - months(today)) / 1000) * 1000;
}

/** Xoá ví đã hết tiền. Các khoản đã ghi và tổng tiền không đổi. */
export function removeWallet(data: FinanceData, id: WalletId): FinanceData {
  const balance = walletBalances(data)[id];
  if (balance !== 0) {
    throw new Error(`Ví còn ${formatVnd(balance)}. Hãy chuyển tiền để số dư về 0 rồi xoá.`);
  }
  if (data.recurring?.some((r) => r.wallet === id)) {
    throw new Error('Ví đang có khoản lặp lại. Hãy dừng khoản đó rồi xoá.');
  }
  return { ...data, banks: data.banks.map((b) => (b.id === id ? { ...b, deleted: true } : b)) };
}

type NewTransaction = Omit<Transaction, 'id'>;
type NewTransfer = Omit<Transfer, 'id'>;

export function addTransaction(data: FinanceData, input: NewTransaction, id = newId()): FinanceData {
  checkEntry(input);
  if (!hasWallet(data, input.wallet)) throw new Error('Hãy chọn ví.');
  const income = input.kind === 'income';
  const category = data.categories.find((c) => c.id === input.categoryId && !!c.income === income);
  if (!income && !category) {
    throw new Error('Hãy chọn khoản nhỏ cho khoản chi.');
  }
  const transaction: Transaction = {
    ...input,
    id,
    categoryId: category?.id ?? null,
    note: input.note.trim(),
  };
  return { ...data, transactions: [transaction, ...data.transactions] };
}

/** Sửa số dư ví cho khớp số tiền thật, bằng cách ghi một khoản thu hoặc chi phần chênh lệch. */
export function adjustBalance(data: FinanceData, wallet: WalletId, actual: number, date: string): FinanceData {
  const { limit } = data.banks.find((b) => b.id === wallet) ?? {};
  if (!isMoney(limit ? Math.abs(actual) : actual)) throw new Error('Số dư phải là số nguyên từ 0 trở lên.');
  const change = actual - walletBalances(data)[wallet];
  if (change === 0) return data;
  const kind = change > 0 ? 'income' : 'expense';
  const categoryId = change > 0 ? 'thu-khac' : 'khac';
  return addTransaction(data, { kind, amount: Math.abs(change), wallet, categoryId, note: 'Điều chỉnh số dư', date });
}

export function addTransfer(data: FinanceData, input: NewTransfer, id = newId()): FinanceData {
  checkEntry(input);
  if (!hasWallet(data, input.from) || !hasWallet(data, input.to) || input.from === input.to) {
    throw new Error('Hãy chọn ví nhận khác ví chuyển.');
  }
  const transfer: Transfer = { ...input, id, note: input.note.trim() };
  return { ...data, transfers: [transfer, ...data.transfers] };
}

export function addDebt(data: FinanceData, input: Omit<Debt, 'id'>, id = newId()): FinanceData {
  checkEntry(input);
  if (!hasWallet(data, input.wallet)) throw new Error('Hãy chọn ví.');
  const person = input.person.trim().normalize('NFC');
  if (!person) throw new Error('Hãy nhập tên người vay hoặc cho vay.');
  if (input.due !== undefined && (!isDate(input.due) || input.due < input.date)) {
    throw new Error('Ngày hẹn trả phải từ ngày vay trở đi.');
  }
  const debt: Debt = { ...input, id, person, note: input.note.trim() };
  return { ...data, debts: [debt, ...(data.debts ?? [])] };
}

/** Ghi khoản này, rồi tự ghi lại mỗi tuần, tháng hoặc năm vào cùng ngày. */
export function addRecurring(data: FinanceData, input: NewTransaction, every: Every, today: string, bill?: boolean): FinanceData {
  const added = addTransaction(data, input);
  // Các lần sau không thuộc sự kiện này, cũng không có ảnh, địa điểm và người đi cùng của lần này.
  const { date, eventId: _event, photo: _photo, photoMore: _more, place: _place, people: _people, ...rest } = added.transactions[0];
  const day = Number(date.slice(8));
  const item: Recurring = { ...rest, id: newId(), every, day, next: nextDue(date, day, every), ...(bill && { bill }) };
  return applyRecurring({ ...added, recurring: [...(data.recurring ?? []), item] }, today);
}

/** Sửa các lần ghi sau. Khoản đã ghi giữ nguyên. */
export function editRecurring(
  data: FinanceData, id: string, input: Omit<Recurring, 'id' | 'kind' | 'day'>, today: string,
): FinanceData {
  checkEntry({ amount: input.amount, date: input.next });
  if (!input.bill && input.next <= today) throw new Error('Lần tới phải từ ngày mai trở đi.');
  if (!hasWallet(data, input.wallet)) throw new Error('Hãy chọn ví.');
  return {
    ...data,
    recurring: data.recurring?.map((r) =>
      r.id === id
        ? {
            ...r, ...input, note: input.note.trim(),
            // Không đổi ngày thì giữ day, vì khoản ngày 31 có lần tới là 28/02. Khoản theo tuần không dùng day nên day đã cũ.
            day: input.next === r.next && r.every !== 'week' ? r.day : Number(input.next.slice(8)),
          }
        : r,
    ),
  };
}

export function stopRecurring(data: FinanceData, id: string): FinanceData {
  const gone = (data.recurring ?? []).filter((r) => r.id === id);
  return throwAway({ ...data, recurring: data.recurring?.filter((r) => r.id !== id) }, ...gone.map((item) => ({ type: 'recurring' as const, item })));
}

/** Hoá đơn kỳ này đã trả hoặc bỏ qua, chờ kỳ sau. */
export function nextBill(data: FinanceData, id: string): FinanceData {
  return { ...data, recurring: data.recurring?.map((r) => (r.id === id ? { ...r, next: nextDue(r.next, r.day, r.every) } : r)) };
}

/** Ghi mọi khoản lặp lại đã tới hạn, trừ hoá đơn. Không có gì tới hạn thì trả về đúng `data` cũ. */
export function applyRecurring(data: FinanceData, today: string): FinanceData {
  let next = data;
  for (const item of data.recurring ?? []) {
    if (item.bill) continue;
    let due = item.next;
    for (; due <= today; due = nextDue(due, item.day, item.every)) {
      const { every: _every, day: _day, next: _next, ...input } = item;
      // Id tính từ khoản lặp và ngày, để hai máy cùng tự ghi một kỳ thì gộp lại vẫn là một khoản.
      const id = `${item.id}-${due}`;
      if (!next.transactions.some((t) => t.id === id)) next = addTransaction(next, { ...input, date: due }, id);
    }
    if (due !== item.next) {
      next = {
        ...next,
        recurring: next.recurring!.map((r) => (r.id === item.id ? { ...r, next: due } : r)),
      };
    }
  }
  return next;
}

export function nextDue(date: string, day: number, every: Every = 'month'): string {
  const [year, month, dayOfMonth] = date.split('-').map(Number);
  if (every === 'week') return toDateString(new Date(year, month - 1, dayOfMonth + 7));
  const target = month - 1 + (every === 'year' ? 12 : 1); // Date đếm tháng từ 0
  const lastDay = new Date(year, target + 1, 0).getDate();
  return toDateString(new Date(year, target, Math.min(day, lastDay)));
}

/** Mọi khoản đã ghi, ngày mới nhất trước; cùng ngày thì khoản ghi sau đứng trước. */
export function entriesOf(data: FinanceData): Entry[] {
  // id bắt đầu bằng thời điểm ghi, nên so theo chữ là so theo thời gian.
  return [...data.transactions, ...data.transfers, ...(data.debts ?? [])].sort((a, b) =>
    (a.date === b.date ? a.id < b.id : a.date < b.date) ? 1 : -1,
  );
}

export function removeEntry(data: FinanceData, id: string): FinanceData {
  return removeEntries(data, new Set([id]));
}

export const DEBT_NAME: Record<DebtType, string> = {
  lend: 'Cho vay', borrow: 'Đi vay', collect: 'Thu nợ', repay: 'Trả nợ',
};

/** Tên khoản và ví, dùng khi hiện danh sách và khi tìm. */
export function describeEntry(data: FinanceData, t: Entry) {
  const walletName = (id: WalletId) => allWallets(data).find((w) => w.id === id)?.name ?? '';
  if ('from' in t) return { title: 'Chuyển tiền', wallet: `${walletName(t.from)} → ${walletName(t.to)}` };
  if ('person' in t) return { title: `${DEBT_NAME[t.type]}: ${t.person}`, wallet: walletName(t.wallet) };
  const category = data.categories.find((c) => c.id === t.categoryId);
  return {
    title: category?.name ?? (t.kind === 'income' ? 'Khoản thu' : 'Khoản chi'),
    wallet: walletName(t.wallet),
  };
}

/** Bỏ dấu và viết thường: "Đổ xăng" -> "do xang". */
export const toPlain = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd');

export type EntryFilter = { wallet?: WalletId; categoryId?: string; from?: string; to?: string };

/** Tìm theo tên khoản, ví, ghi chú, ngày hoặc số tiền; gõ không dấu cũng ra. Kèm lọc theo ví, mục, khoảng ngày. */
export function searchEntries(data: FinanceData, query: string, filter: EntryFilter = {}): Entry[] {
  const { wallet: inWallet, categoryId, from, to } = filter;
  const words = toPlain(query).split(/\s+/).filter(Boolean);
  const family = categoryId ? familyOf(data.categories, categoryId) : undefined;
  if (words.length === 0 && !Object.values(filter).some(Boolean)) return [];
  return entriesOf(data).filter((t) => {
    if ((from && t.date < from) || (to && t.date > to)) return false;
    if (inWallet && !('from' in t ? [t.from, t.to] : [t.wallet]).includes(inWallet)) return false;
    if (family && !('kind' in t && t.categoryId && family.has(t.categoryId))) return false;
    const { title, wallet } = describeEntry(data, t);
    const text = toPlain([title, wallet, t.note, 'kind' in t && t.place, 'kind' in t && t.people, formatDate(t.date), t.amount, formatVnd(t.amount)].filter(Boolean).join(' '));
    return words.every((word) => text.includes(word));
  });
}

/** Id mục lớn của một mục; mục đứng riêng thì là chính nó. */
export function rootOf<T extends string | null>(categories: Category[], id: T): T | string {
  const category = categories.find((c) => c.id === id);
  const parent = categories.find((c) => c.id === category?.parent);
  return category && parent && !parent.deleted && !parent.parent && !!parent.income === !!category.income ? parent.id : id;
}

/** Một mục cùng các mục con của nó. */
export const familyOf = (categories: Category[], id: string) =>
  new Set([id, ...categories.filter((c) => c.parent === id && rootOf(categories, c.id) === id).map((c) => c.id)]);

/** Xếp mục con ngay sau mục lớn, còn lại giữ thứ tự người dùng đã đặt. */
export function inTree(categories: Category[]): Category[] {
  const isRoot = (c: Category) => rootOf(categories, c.id) === c.id;
  return categories.filter(isRoot).flatMap((root) => [root, ...categories.filter((c) => !isRoot(c) && c.parent === root.id)]);
}

/** Lưu một khoản nhỏ: id đã có thì sửa, chưa có thì thêm vào cuối. */
export function saveCategory(data: FinanceData, input: Category): FinanceData {
  const category = { ...input, name: input.name.trim().normalize('NFC') };
  if (!category.name) throw new Error('Hãy nhập tên khoản nhỏ.');
  if (!isMoney(category.budget ?? 0) || !isMoney(category.weekBudget ?? 0)) throw new Error('Ngân sách phải là số nguyên từ 0 trở lên.');
  const same = (c: Category) => !c.deleted && !!c.income === !!category.income && c.name.toLowerCase() === category.name.toLowerCase();
  if (data.categories.some((c) => c.id !== category.id && same(c))) {
    throw new Error(`Khoản "${category.name}" đã có rồi.`);
  }
  if (category.parent) {
    if (rootOf([...data.categories.filter((c) => c.id !== category.id), category], category.id) === category.id) throw new Error('Hãy chọn mục lớn khác.');
    if (familyOf(data.categories.filter((c) => !c.deleted), category.id).size > 1) throw new Error('Khoản này đang có khoản con nên không nằm trong khoản khác được.');
  }
  const categories = data.categories.some((c) => c.id === category.id)
    ? data.categories.map((c) => (c.id === category.id ? category : c))
    : [...data.categories, category];
  return { ...data, categories };
}

/** Đặt ngân sách cả tháng. 0 là bỏ. */
export function setMonthBudget(data: FinanceData, budget: number): FinanceData {
  if (!isMoney(budget)) throw new Error('Ngân sách phải là số nguyên từ 0 trở lên.');
  return { ...data, budget };
}

/** Đặt ngân sách cả tuần. 0 là bỏ. */
export function setWeekBudget(data: FinanceData, weekBudget: number): FinanceData {
  if (!isMoney(weekBudget)) throw new Error('Ngân sách phải là số nguyên từ 0 trở lên.');
  return { ...data, weekBudget };
}

/** Đưa một khoản nhỏ lên đầu danh sách chọn. */
export function moveCategoryFirst(data: FinanceData, id: string): FinanceData {
  const isIt = (c: Category) => c.id === id;
  return { ...data, categories: [...data.categories.filter(isIt), ...data.categories.filter((c) => !isIt(c))] };
}

/** Lưu một sự kiện: id đã có thì sửa, chưa có thì thêm lên đầu. */
export function saveEvent(data: FinanceData, input: Event): FinanceData {
  const event = { ...input, name: input.name.trim().normalize('NFC') };
  const events = data.events ?? [];
  if (!event.name) throw new Error('Hãy nhập tên chuyến đi hoặc sự kiện.');
  if (events.some((e) => e.id !== event.id && e.name.toLowerCase() === event.name.toLowerCase())) {
    throw new Error(`"${event.name}" đã có rồi.`);
  }
  if (!isPlan(event)) throw new Error('Kế hoạch có số người, ngày giờ hoặc chi phí không hợp lệ.');
  return {
    ...data,
    events: events.some((e) => e.id === event.id)
      ? events.map((e) => (e.id === event.id ? event : e))
      : [event, ...events],
  };
}

/** Xoá sự kiện. Các khoản đã ghi vẫn giữ, chỉ thôi gắn với sự kiện. */
export function removeEvent(data: FinanceData, id: string): FinanceData {
  const gone = (data.events ?? []).filter((e) => e.id === id);
  const links = data.transactions.filter((t) => t.eventId === id).map((t) => t.id);
  const next = {
    ...data,
    travelId: data.travelId === id ? undefined : data.travelId,
    events: data.events?.filter((e) => e.id !== id),
    transactions: data.transactions.map((t) => (t.eventId === id ? { ...t, eventId: undefined } : t)),
  };
  return throwAway(next, ...gone.map((item) => ({ type: 'event' as const, item, links })));
}

/** Đổi mục hoặc ví của nhiều khoản. Khoản không hợp (mục khác loại thu chi, chuyển tiền) thì giữ nguyên. */
export function editEntries(data: FinanceData, ids: ReadonlySet<string>, change: { categoryId: string } | { wallet: WalletId }): FinanceData {
  if ('wallet' in change) {
    if (!hasWallet(data, change.wallet)) throw new Error('Hãy chọn ví.');
    const move = <T extends { id: string; wallet: WalletId }>(t: T): T => (ids.has(t.id) && t.wallet !== change.wallet ? { ...t, ...change } : t);
    return { ...data, transactions: data.transactions.map(move), debts: data.debts?.map(move) };
  }
  const category = data.categories.find((c) => c.id === change.categoryId && !c.deleted);
  if (!category) throw new Error('Hãy chọn mục.');
  const kind = category.income ? 'income' : 'expense';
  return {
    ...data,
    transactions: data.transactions.map((t) => (ids.has(t.id) && t.kind === kind && t.categoryId !== category.id ? { ...t, ...change } : t)),
  };
}

export function removeEntries(data: FinanceData, ids: ReadonlySet<string>): FinanceData {
  const keep = (t: { id: string }) => !ids.has(t.id);
  return { ...data, transactions: data.transactions.filter(keep), transfers: data.transfers.filter(keep), debts: data.debts?.filter(keep) };
}

/** Xoá theo ý người dùng: khoản chuyển vào Thùng rác để còn lấy lại được. */
export function deleteEntries(data: FinanceData, ids: ReadonlySet<string>, today = toDateString(new Date())): FinanceData {
  const gone = entriesOf(data).filter((t) => ids.has(t.id)).map((t) => ({ ...t, deletedAt: today }));
  return { ...removeEntries(data, ids), trash: [...gone, ...(data.trash ?? [])] };
}

export const binId = (type: Removed['type'], id: string | number, bookId = '') => `${type}:${bookId}:${id}`;

/** Bỏ các thứ vào Thùng rác. Nơi gọi tự gỡ chúng khỏi chỗ cũ. */
export function throwAway(data: FinanceData, ...things: Thrown[]): FinanceData {
  if (things.length === 0) return data;
  const at = toDateString(new Date());
  const added = things.map((x): Removed => {
    const bookId = ['task', 'kind', 'book'].includes(x.type) ? undefined : (data.bookId ?? 'main');
    return { ...x, id: binId(x.type, x.item.id, bookId), at, ...(bookId && { bookId }) };
  });
  const ids = new Set(added.map((x) => x.id));
  return { ...data, bin: [...added, ...(data.bin ?? []).filter((x) => !ids.has(x.id))] };
}

/** Đưa các khoản về đúng như lúc trước, kể cả khoản đã xoá. */
export function restoreEntries(data: FinanceData, trashed: (Entry & { deletedAt?: string })[]): FinanceData {
  const entries = trashed.map(({ deletedAt: _, ...t }) => t as Entry);
  const live = new Set(walletsOf(data).map((w) => w.id));
  if (entries.some((t) => !('from' in t ? [t.from, t.to] : [t.wallet]).every((id) => live.has(id)))) {
    throw new Error('Ví của khoản này đã xoá nên không lấy lại được.');
  }
  const ids = new Set(entries.map((t) => t.id));
  const rest = removeEntries(data, ids);
  const back = entries.filter((t) => 'kind' in t).map((t) => (t.eventId && !data.events?.some((e) => e.id === t.eventId) ? { ...t, eventId: undefined } : t));
  return {
    ...rest,
    ...(data.trash && { trash: data.trash.filter((t) => !ids.has(t.id)) }),
    transactions: [...back, ...rest.transactions],
    transfers: [...entries.filter((t) => 'from' in t), ...rest.transfers],
    debts: [...entries.filter((t) => 'person' in t), ...(rest.debts ?? [])],
  };
}

/** Xoá khoản nhỏ khỏi danh sách chọn. Khoản đã ghi, khoản lặp lại và số dư không đổi. */
export function removeCategory(data: FinanceData, id: string): FinanceData {
  const gone = data.categories.filter((c) => c.id === id);
  return throwAway(hideCategory(data, id), ...gone.map((item) => ({ type: 'category' as const, item })));
}

const hideCategory = (data: FinanceData, id: string): FinanceData =>
  ({ ...data, categories: data.categories.map((c) => (c.id === id ? { ...c, deleted: true } : c)) });

/** Chuyển mọi khoản đã ghi và khoản lặp lại của mục `from` sang mục `to`, rồi bỏ mục `from`. */
export function mergeCategory(data: FinanceData, from: string, to: string): FinanceData {
  const kindOf = (id: string) => data.categories.find((c) => c.id === id && !c.deleted);
  if (from === to || !kindOf(from) || !kindOf(to) || !!kindOf(from)!.income !== !!kindOf(to)!.income) {
    throw new Error('Hãy chọn mục khác để gộp vào.');
  }
  const move = <T extends { categoryId: string | null }>(t: T): T => (t.categoryId === from ? { ...t, categoryId: to } : t);
  // Mục con của mục bị gộp chuyển theo sang mục lớn của mục nhận.
  const root = rootOf(data.categories, to) === from ? to : rootOf(data.categories, to);
  const categories = data.categories.map((c) => (c.parent === from ? { ...c, parent: c.id === root ? undefined : root } : c));
  return hideCategory({ ...data, categories, transactions: data.transactions.map(move), recurring: data.recurring?.map(move) }, from);
}

/** Thêm các khoản nhỏ có sẵn vào dữ liệu lưu từ bản cũ, đúng một lần. Tên người dùng đã đặt thì bỏ qua. */
function addPresets(saved: FinanceData): FinanceData {
  const data = saved.hasIncomePresets
    ? saved
    : { ...saved, categories: [...saved.categories, ...INCOME_PRESETS], hasIncomePresets: true };
  if (data.hasPresets) return data;
  const names = new Set(data.categories.filter((c) => !c.income).map((c) => c.name.toLowerCase()));
  const missing = PRESETS.filter((p) => !names.has(p.name.toLowerCase()));
  const isOther = (c: Category) => c.id === 'khac'; // "Khác" luôn đứng cuối
  return {
    ...data,
    categories: [...data.categories.filter((c) => !isOther(c)), ...missing, ...data.categories.filter(isOther)],
    hasPresets: true,
  };
}

/** "1.500.000 đ" -> 1500000. Ô nhập chỉ giữ chữ số, tối đa 12 chữ số. */
export function parseVnd(text: string): number {
  return Number(text.replace(/\D/g, '').slice(0, 12));
}

export function formatVnd(amount: number): string {
  const digits = String(Math.abs(amount)).replace(/\B(?=(\d{3})+$)/g, '.');
  return `${amount < 0 ? '-' : ''}${digits} đ`;
}

/** 45000 -> "45k", 1250000 -> "1,3tr", 2000000000 -> "2tỷ". Chỉ dùng ở chỗ hẹp như ô lịch. */
/** Số tiền ở chỗ dễ bị người khác nhìn thấy, che đi khi người dùng bấm hình con mắt. */
export const shownVnd = (data: FinanceData, amount: number) => (data.hideMoney ? '••••••' : formatVnd(amount));

export function shortVnd(amount: number): string {
  // 999.500 trở lên làm tròn thành 1000k, nên chuyển sang tr.
  const [unit, name] = amount >= 999_500_000 ? [1e9, 'tỷ'] : amount >= 999_500 ? [1e6, 'tr'] : [1e3, 'k'];
  const value = amount / unit;
  return `${String(Number(value.toFixed(value < 100 ? 1 : 0))).replace('.', ',')}${name}`;
}

/** 2026-12-25 -> 25/12/2026 */
export const formatDate = (date: string) => date.split('-').reverse().join('/');

export function toDateString(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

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
    [data.banks, data.categories, data.events ?? [], data.books ?? [], data.taskKinds ?? []].every(
      (list) =>
        Array.isArray(list) &&
        list.every((x) => typeof x?.id === 'string' && typeof x.name === 'string'),
    ) &&
    allWallets(data).every((w) => hasWallet(data, w.id) && (w.goalDate === undefined || isDate(w.goalDate)) && isValidCard(w)) &&
    isMoney(data.budget ?? 0) && isMoney(data.weekBudget ?? 0) &&
    isMoney(data.monthStart ?? 1) && (data.monthStart ?? 1) >= 1 && (data.monthStart ?? 1) <= MAX_MONTH_START &&
    (data.notify === undefined || (typeof data.notify === 'object' && data.notify !== null && Object.values(data.notify).every((t) => t === 'off' || (typeof t === 'string' && TIME.test(t))))) &&
    [0, 1].includes(data.weekStart ?? 1) &&
    Number.isInteger(data.yearStart ?? 1) && (data.yearStart ?? 1) >= 1 && (data.yearStart ?? 1) <= 12 &&
    [undefined, 'income', 'expense'].includes(data.defaultKind) &&
    Array.isArray(data.shopping ?? []) &&
    (data.shopping ?? []).every((x) => typeof x?.id === 'string' && typeof x.name === 'string' && isMoney(x.price ?? 0)) &&
    Array.isArray(data.home ?? []) && (data.home ?? []).every((x) => typeof x?.id === 'string') &&
    Object.values(data.rates ?? {}).every((rate) => Number.isFinite(rate) && rate > 0) &&
    (data.taskKinds ?? []).every((k) => /^#[0-9a-f]{6}$/i.test(k.color)) &&
    (data.events ?? []).every(isPlan) &&
    [data.transactions, data.transfers, data.debts ?? [], data.trash ?? []].every(
      (list) =>
        Array.isArray(list) &&
        list.every((t) => typeof t?.id === 'string' && isMoney(t.amount) && isDate(t.date)),
    ) &&
    (data.trash ?? []).every((t) => t.deletedAt === undefined || isDate(t.deletedAt)) &&
    Array.isArray(data.bin ?? []) &&
    (data.bin ?? []).every((x) => typeof x?.id === 'string' && typeof x.type === 'string' && isDate(x.at) && ['string', 'number'].includes(typeof x.item?.id)) &&
    [undefined, 1, 3, 7].includes(data.backupEvery) &&
    data.transactions.every(
      (t) => (t.kind === 'income' || t.kind === 'expense') && hasWallet(data, t.wallet) && [t.photo, t.place, t.people, ...(Array.isArray(t.photoMore ?? []) ? (t.photoMore ?? []) : [0])].every((x) => x === undefined || typeof x === 'string'),
    ) &&
    data.transfers.every((t) => hasWallet(data, t.from) && hasWallet(data, t.to)) &&
    (data.debts ?? []).every(
      (t) => Object.hasOwn(DEBT_NAME, t.type) && typeof t.person === 'string' && hasWallet(data, t.wallet) &&
        (t.due === undefined || isDate(t.due)),
    ) &&
    (data.recurring ?? []).every(
      (r) =>
        isMoney(r.amount) && r.amount > 0 && isDate(r.next) && r.day >= 1 && r.day <= 31 &&
        [undefined, 'week', 'month', 'year'].includes(r.every) &&
        hasWallet(data, r.wallet) &&
        (r.kind === 'income' || data.categories.some((c) => c.id === r.categoryId)),
    );
  if (!valid) throw new Error('Dữ liệu thu chi đã lưu không đọc được.');
  return addPresets(data.books ? { ...data, books: data.books.map((b) => ({ ...b, data: parseSaved(JSON.stringify(b.data)) })) } : data);
}

function checkEntry(input: { amount: number; date: string }) {
  if (!isMoney(input.amount) || input.amount === 0) {
    throw new Error('Số tiền phải là số nguyên lớn hơn 0.');
  }
  if (!isDate(input.date)) throw new Error('Ngày không hợp lệ.');
}

function isPlan({ people = 1, plan = [], packing = [], shares = [] }: Event): boolean {
  return (
    [packing, shares].every((list) => Array.isArray(list) && list.every((x) => typeof x?.id === 'string' && typeof x.name === 'string')) &&
    shares.every((x) => isMoney(x.paid)) &&
    Number.isInteger(people) && people >= 1 && people <= 99 && Array.isArray(plan) &&
    plan.every(
      (x) =>
        [x?.id, x?.name, x?.place].every((text) => typeof text === 'string') && PLAN_TYPES.includes(x.type) &&
        isDate(x.date) && TIME.test(x.time) && isMoney(x.cost),
    )
  );
}

function hasWallet(data: FinanceData, id: WalletId): boolean {
  const opening = data.openingBalances?.[id];
  return Number.isInteger(opening) && isMoney(Math.abs(opening));
}

/** Không phải thẻ tín dụng, hoặc là thẻ có hạn mức và ngày trả hợp lệ. */
function isValidCard({ limit, payDay = 1, closeDay = 1 }: Bank): boolean {
  return limit === undefined || (isMoney(limit) && limit > 0 && [payDay, closeDay].every((day) => Number.isInteger(day) && day >= 1 && day <= 31));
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
