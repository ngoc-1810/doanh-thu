// Kế hoạch chuyến đi: chỉ tính toán và ghép đường dẫn bản đồ, không đụng tới màn hình.
import type { IconName } from '../ui';
import { formatDate, formatVnd, PLAN_TYPES, saveEvent, type Event, type FinanceData, type PlanItem, type PlanType } from './model';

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

const withPlan = (data: FinanceData, eventId: string, change: (plan: PlanItem[]) => PlanItem[]) => {
  const event = data.events?.find((e) => e.id === eventId);
  if (!event) throw new Error('Chuyến đi này không còn nữa.');
  return saveEvent(data, { ...event, plan: change(event.plan ?? []) });
};

/** Thêm hoặc sửa một mục trong kế hoạch. */
export function savePlanItem(data: FinanceData, eventId: string, input: PlanItem): FinanceData {
  const item = { ...input, name: input.name.trim().normalize('NFC'), place: input.place.trim() };
  if (!item.name) throw new Error('Hãy nhập tên chỗ hoặc việc.');
  return withPlan(data, eventId, (plan) =>
    plan.some((x) => x.id === item.id) ? plan.map((x) => (x.id === item.id ? item : x)) : [...plan, item],
  );
}

export const removePlanItem = (data: FinanceData, eventId: string, id: string) =>
  withPlan(data, eventId, (plan) => plan.filter((x) => x.id !== id));

/**
 * Đường dẫn mở app bản đồ. Ô địa chỉ có link chia sẻ thì mở đúng link đó; chỉ có chữ thì tìm theo chữ;
 * để trống thì tìm theo tên chỗ và tên chuyến, ví dụ "Bánh căn Nhà Chung, Đà Lạt".
 */
export function mapUrls({ name, place }: Pick<PlanItem, 'name' | 'place'>, trip: string, os: string) {
  const link = place.match(/https?:\/\/\S+/i)?.[0];
  const query = encodeURIComponent(place && !link ? place : `${name}, ${trip}`);
  const google = link ?? `https://www.google.com/maps/search/?api=1&query=${query}`;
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
