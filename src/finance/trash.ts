import { addDays, toDate, validateTask, type Task } from '../schedule/model';
import { checkName, current } from './books';
import {
  binId, nextDue, parseSaved, saveCategory, saveEvent, setWallets, walletsOf, type Event, type FinanceData, type PlanItem, type Removed,
} from './model';
import { saveKind } from '../schedule/kinds';
import { editEvent, planTask, savePlanItem } from './trip';

/** Để trong Thùng rác bao nhiêu ngày rồi tự xoá hẳn. */
export const KEEP_DAYS = 30;

/** Số ngày còn lại trước khi tự xoá hẳn. */
export const daysLeft = (at: string, today: string) =>
  Math.max(0, KEEP_DAYS - Math.round((toDate(today).getTime() - toDate(at).getTime()) / 86_400_000));

/** Các thứ đã xoá (trừ khoản thu chi, nằm ở `trash`) của sổ đang mở và của chung cả app. */
export const binOf = (data: FinanceData) => (data.bin ?? []).filter((r) => !r.bookId || r.bookId === current(data).id);

/** Bỏ hẳn thứ đã nằm quá 30 ngày. Khoản xoá từ bản app cũ chưa có ngày thì tính từ hôm nay. Không có gì đổi thì trả về đúng `data` cũ. */
export function tidyTrash(data: FinanceData, today: string): FinanceData {
  const first = addDays(today, -KEEP_DAYS);
  const tidy = (d: FinanceData): FinanceData =>
    d.trash?.some((t) => !t.deletedAt || t.deletedAt <= first)
      ? { ...d, trash: d.trash.map((t) => ({ ...t, deletedAt: t.deletedAt ?? today })).filter((t) => t.deletedAt > first) }
      : d;
  let next = tidy(data);
  if (data.bin?.some((r) => r.at <= first)) next = { ...next, bin: data.bin.filter((r) => r.at > first) };
  const books = data.books?.map((b) => {
    const kept = tidy(b.data);
    return kept === b.data ? b : { ...b, data: kept };
  });
  return books?.some((b, i) => b !== data.books![i]) ? { ...next, books } : next;
}

/** Việc cần đưa lại vào Lịch khi lấy lại một thứ: chính việc đó, hoặc lời nhắc của các chỗ trong chuyến đi còn chưa tới. */
export function tasksOf(data: FinanceData, r: Removed, now: Date): Task[] {
  if (r.type === 'task') return [r.item];
  const plan = (event: Event, items: PlanItem[] = []): Task[] =>
    items
      .filter((x) => x.taskId !== undefined && toDate(x.date, x.time) > now)
      .map((x) => ({ ...planTask(event.name, x), id: x.taskId!, doneDays: [] }));
  if (r.type === 'event') return plan(r.item, r.item.plan);
  if (r.type === 'book') return (r.item.data.events ?? []).flatMap((e) => plan(e, e.plan));
  const event = r.type === 'plan' && data.events?.find((e) => e.id === r.eventId);
  return event ? plan(event, [r.item as PlanItem]) : [];
}

/** Đưa một thứ từ Thùng rác về chỗ cũ. Không đưa về được thì ném lỗi, thứ đó vẫn nằm trong Thùng rác. */
export function restoreRemoved(data: FinanceData, r: Removed, today: string): FinanceData {
  const back = putBack(data, r, today);
  // Đọc lại như lúc mở app, để không bao giờ lưu thứ làm app không mở được.
  return parseSaved(JSON.stringify({ ...back, bin: back.bin?.filter((x) => x.id !== r.id) }));
}

function putBack(data: FinanceData, r: Removed, today: string): FinanceData {
  switch (r.type) {
    case 'task': {
      const wrong = validateTask(r.item);
      if (wrong) throw new Error(wrong);
      return data;
    }
    case 'kind':
      return saveKind(data, r.item);
    case 'book':
      checkName(data, r.item.name);
      return { ...data, books: [...(data.books ?? []), r.item] };
    case 'event': {
      const links = new Set(r.links);
      const next = saveEvent(data, r.item);
      return { ...next, transactions: next.transactions.map((t) => (links.has(t.id) && !t.eventId ? { ...t, eventId: r.item.id } : t)) };
    }
    case 'plan':
      return savePlanItem(needTrip(data, r.eventId), r.eventId, r.item);
    case 'pack':
      return editEvent(needTrip(data, r.eventId), r.eventId, (e) => ({ packing: [...(e.packing ?? []), r.item] }));
    case 'recurring': {
      if (!walletsOf(data).some((w) => w.id === r.item.wallet)) throw new Error('Ví của khoản lặp lại này đã xoá nên chưa lấy lại được.');
      let { next } = r.item;
      // Các kỳ trôi qua lúc nằm trong Thùng rác thì bỏ, không tự ghi bù.
      while (!r.item.bill && next <= today) next = nextDue(next, r.item.day, r.item.every);
      return { ...data, recurring: [...(data.recurring ?? []), { ...r.item, next }] };
    }
    case 'shop':
      return { ...data, shopping: [...(data.shopping ?? []), r.item] };
    case 'category': {
      const now = data.categories.find((x) => x.id === r.item.id) ?? r.item;
      const parent = data.categories.some((x) => x.id === now.parent && !x.deleted && !x.parent) ? now.parent : undefined;
      return saveCategory(data, { ...now, parent, deleted: undefined });
    }
    case 'wallet':
      return setWallets(data, data.banks.map((b) => (b.id === r.item.id ? { ...b, deleted: undefined } : b)), data.openingBalances);
  }
}

function needTrip(data: FinanceData, id: string): FinanceData {
  if (!data.events?.some((e) => e.id === id)) throw new Error('Chuyến đi có mục này đã xoá. Hãy lấy lại chuyến đi trước.');
  return data;
}

/** Mã của mọi thứ đang còn, để thứ vừa xoá ở máy này vừa sửa ở máy kia không nằm cả hai chỗ. */
export function liveIds(data: FinanceData, tasks: Task[]): Set<string> {
  const books = [{ ...current(data), data }, ...(data.books ?? [])];
  return new Set([
    ...tasks.map((t) => binId('task', t.id)),
    ...(data.taskKinds ?? []).map((k) => binId('kind', k.id)),
    ...books.flatMap(({ id: book, data: d }) => [
      binId('book', book),
      ...(d.events ?? []).flatMap((e) => [
        binId('event', e.id, book), ...(e.plan ?? []).map((x) => binId('plan', x.id, book)), ...(e.packing ?? []).map((x) => binId('pack', x.id, book)),
      ]),
      ...(d.recurring ?? []).map((x) => binId('recurring', x.id, book)),
      ...(d.shopping ?? []).map((x) => binId('shop', x.id, book)),
      ...d.categories.filter((x) => !x.deleted).map((x) => binId('category', x.id, book)),
      ...d.banks.filter((x) => !x.deleted).map((x) => binId('wallet', x.id, book)),
    ]),
  ]);
}
