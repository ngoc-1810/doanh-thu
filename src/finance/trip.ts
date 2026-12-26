// Kế hoạch chuyến đi: chỉ tính toán và ghép đường dẫn bản đồ, không đụng tới màn hình.
import type { IconName } from '../ui';
import { addDays } from '../schedule/model';
import { formatDate, formatVnd, PLAN_TYPES, saveEvent, throwAway, type Event, type FinanceData, type PlanItem, type PlanType, type Share } from './model';

export const PLAN_LOOK: Record<PlanType, { label: string; icon: IconName; color: string }> = {
  go: { label: 'Đi lại', icon: 'bus', color: '#1B6CB0' },
  sleep: { label: 'Ngủ', icon: 'bed', color: '#6A4BB0' },
  eat: { label: 'Ăn', icon: 'silverware-fork-knife', color: '#A65A00' },
  play: { label: 'Chơi', icon: 'ticket', color: '#1E7A3C' },
  other: { label: 'Khác', icon: 'dots-horizontal', color: '#4F6470' },
};

/** Mỗi người góp bao nhiêu, làm tròn lên nghìn đồng để không thiếu. */
export const perPerson = (total: number, people = 1) => (people > 1 ? Math.ceil(total / people / 1000) * 1000 : total);

/** Chi phí của cả nhóm cho một chỗ. */
export const costOf = ({ cost, each }: Pick<PlanItem, 'cost' | 'each'>, people = 1) => (each ? cost * people : cost);

/** Các ngày của kế hoạch theo thứ tự, việc trong ngày xếp theo giờ, kèm tổng dự tính. */
export function planOf({ plan = [], people }: Pick<Event, 'plan' | 'people'>) {
  const items = [...plan].sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
  const sum = (list: PlanItem[]) => list.reduce((total, x) => total + costOf(x, people), 0);
  return {
    total: sum(items),
    byType: PLAN_TYPES.map((type) => ({ type, cost: sum(items.filter((x) => x.type === type)) })).filter((x) => x.cost > 0),
    days: [...new Set(items.map((x) => x.date))].map((date) => {
      const list = items.filter((x) => x.date === date);
      return { date, items: list, cost: sum(list) };
    }),
  };
}

/** Tên tự đặt khi người dùng để trống: Chuyến đi 1, Chuyến đi 2, bỏ qua số đã dùng. */
export function autoTripName({ events = [] }: Pick<FinanceData, 'events'>): string {
  const used = new Set(events.map((e) => e.name.toLowerCase()));
  let n = 1;
  while (used.has(`chuyến đi ${n}`)) n++;
  return `Chuyến đi ${n}`;
}

const daysFrom = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** Chuyến đang đi, không có thì chuyến sắp đi gần nhất. left là còn mấy ngày, từ 0 trở xuống là đang đi; day là ngày gần nhất có kế hoạch. */
export function nextTrip(data: Pick<FinanceData, 'events'>, today: string) {
  return (data.events ?? [])
    .flatMap((event) => {
      const { days } = planOf(event);
      const day = days.find((d) => d.date >= today);
      if (event.ended || !day) return [];
      const [first, last] = [days[0].date, days[days.length - 1].date];
      return [{ event, day, first, left: daysFrom(today, first), length: daysFrom(first, last) + 1 }];
    })
    .sort((a, b) => (a.first < b.first ? -1 : 1))[0];
}

/** Các ngày cần báo của chuyến: trước một ngày, rồi từng ngày có kế hoạch. */
export function tripDates(event: Event): { date: string; title: string; text: string }[] {
  const { days, total } = planOf(event);
  if (!days[0]) return [];
  const list = (items: PlanItem[]) => items.map((x) => `${x.time} ${x.name}`).join(', ');
  const [first] = days;
  return [
    { date: addDays(first.date, -1), title: `Ngày mai đi ${event.name}`, text: total > 0 ? `Dự tính ${formatVnd(total)}.` : list(first.items) },
    ...days.map((d, i) => ({
      date: d.date, text: list(d.items),
      title: i === 0 ? `Hôm nay đi ${event.name}` : `${event.name}, ngày ${daysFrom(first.date, d.date) + 1}`,
    })),
  ];
}

/** Đổi một phần của chuyến đi, luôn tính trên dữ liệu mới nhất. */
export function editEvent(data: FinanceData, id: string, change: (event: Event) => Partial<Event>): FinanceData {
  const event = data.events?.find((e) => e.id === id);
  if (!event) throw new Error('Chuyến đi này không còn nữa.');
  return saveEvent(data, { ...event, ...change(event) });
}

const withPlan = (data: FinanceData, eventId: string, change: (plan: PlanItem[]) => PlanItem[]) =>
  editEvent(data, eventId, (event) => ({ plan: change(event.plan ?? []) }));

/** Lưu danh sách người và số tiền đã trả. */
export function saveShares(data: FinanceData, eventId: string, input: Share[]): FinanceData {
  const shares = input.map((x) => ({ ...x, name: x.name.trim().normalize('NFC') }));
  if (shares.some((x) => !x.name)) throw new Error('Hãy nhập tên từng người.');
  if (new Set(shares.map((x) => x.name.toLowerCase())).size < shares.length) throw new Error('Có hai người trùng tên.');
  return editEvent(data, eventId, () => ({ shares }));
}

/** Ai đưa ai bao nhiêu để mọi người chi đều nhau. Lẻ đồng thì những người đầu danh sách chịu thêm 1 đồng. */
export function settleShares(shares: Share[]): { from: string; to: string; amount: number }[] {
  const total = shares.reduce((sum, x) => sum + x.paid, 0);
  const base = Math.floor(total / shares.length);
  const extra = total - base * shares.length;
  const left = shares.map((x, i) => ({ name: x.name, amount: x.paid - base - (i < extra ? 1 : 0) }));
  const moves: { from: string; to: string; amount: number }[] = [];
  // Mỗi lần ghép người thiếu nhiều nhất với người dư nhiều nhất nên luôn xong một người, tối đa số người trừ 1 lượt.
  for (;;) {
    left.sort((a, b) => a.amount - b.amount);
    const [from, to] = [left[0], left.at(-1)];
    if (!from || !to || to.amount <= 0) return moves;
    const amount = Math.min(-from.amount, to.amount);
    moves.push({ from: from.name, to: to.name, amount });
    from.amount += amount;
    to.amount -= amount;
  }
}

/** Kết quả chia tiền dạng chữ để gửi cho cả nhóm. */
export function sharesText(name: string, shares: Share[]): string {
  const total = shares.reduce((sum, x) => sum + x.paid, 0);
  const moves = settleShares(shares);
  return [
    `Chia tiền ${name}`,
    `Tổng ${formatVnd(total)}, ${shares.length} người, mỗi người ${formatVnd(Math.round(total / shares.length))}`,
    '',
    ...shares.map((x) => `${x.name} đã trả ${formatVnd(x.paid)}`),
    '',
    ...(moves.length > 0 ? moves.map((m) => `${m.from} đưa ${m.to} ${formatVnd(m.amount)}`) : ['Không ai phải đưa thêm.']),
  ].join('\n');
}

/** Thêm hoặc sửa một mục trong kế hoạch. */
export function savePlanItem(data: FinanceData, eventId: string, input: PlanItem): FinanceData {
  const item = { ...input, name: input.name.trim().normalize('NFC'), place: input.place.trim() };
  if (!item.name) throw new Error('Hãy nhập tên chỗ hoặc việc.');
  return withPlan(data, eventId, (plan) =>
    plan.some((x) => x.id === item.id) ? plan.map((x) => (x.id === item.id ? item : x)) : [...plan, item],
  );
}

export function removePlanItem(data: FinanceData, eventId: string, id: string): FinanceData {
  const gone = (data.events?.find((e) => e.id === eventId)?.plan ?? []).filter((x) => x.id === id);
  const next = withPlan(data, eventId, (plan) => plan.filter((x) => x.id !== id));
  return throwAway(next, ...gone.map((item) => ({ type: 'plan' as const, item, eventId })));
}

/** Việc nhắc trong Lịch của một chỗ trong kế hoạch. */
export const planTask = (trip: string, item: PlanItem) =>
  ({ title: `${trip}: ${item.name.trim()}`, day: item.date, time: item.time, repeat: 'none' as const });

/** Ô `place` giữ cả địa chỉ và link bản đồ, cách nhau một dấu cách. */
export function splitPlace(place: string): { address: string; link: string } {
  const link = place.match(/https?:\/\/\S+/i)?.[0] ?? '';
  return { address: place.replace(link, '').trim(), link };
}

/**
 * Đường dẫn mở app bản đồ. Ô địa chỉ có link chia sẻ thì mở đúng link đó; chỉ có chữ thì tìm theo chữ;
 * để trống thì tìm theo tên chỗ và tên chuyến, ví dụ "Bánh căn Nhà Chung, Đà Lạt".
 */
export function mapUrls({ name, place }: Pick<PlanItem, 'name' | 'place'>, trip: string, os: string) {
  const { address, link } = splitPlace(place);
  const query = encodeURIComponent(address || `${name}, ${trip}`);
  const google = link || `https://www.google.com/maps/search/?api=1&query=${query}`;
  // Android tự hỏi mở bằng app bản đồ nào; iPhone không có cách hỏi nên mở Bản đồ của Apple.
  const other = os === 'android' ? `geo:0,0?q=${query}` : `https://maps.apple.com/?q=${query}`;
  return { google, other };
}

/** Kế hoạch dạng chữ để gửi cho người đi cùng, mỗi chỗ kèm link bản đồ. */
export function tripText(event: Event): string {
  const { name, people = 1 } = event;
  const { days, total } = planOf(event);
  const lines = days.flatMap((day) => [
    '',
    `Ngày ${formatDate(day.date)}`,
    ...day.items.flatMap((x) => {
      const cost = costOf(x, people);
      return [`${x.time} ${x.name}${cost > 0 ? ` (${formatVnd(cost)})` : ''}`, ...(x.place ? [mapUrls(x, name, '').google] : [])];
    }),
  ]);
  const money = total > 0 ? ['', `Dự tính ${formatVnd(total)}, ${people} người, mỗi người ${formatVnd(perPerson(total, people))}`] : [];
  return [`Kế hoạch ${name}`, ...lines, ...money].join('\n');
}
