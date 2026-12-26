import type { FinanceData } from './model';

/** Các mục ở Trang chủ, theo thứ tự có sẵn. Thẻ tổng tiền luôn hiện nên không nằm ở đây. */
export const HOME_NAME = {
  tasks: 'Lịch đã hẹn', trip: 'Chuyến đi', countdown: 'Đếm ngược', upcoming: 'Sắp tới', shopping: 'Cần mua',
  week: 'Chi tuần này', recent: 'Vừa ghi',
};
export type HomeId = keyof typeof HOME_NAME;
type HomeItem = { id: HomeId; hidden?: boolean };

/** Thứ tự người dùng đã chọn; mục mới thêm ở bản sau thì nằm cuối. */
export function homeItems(data: FinanceData | null): HomeItem[] {
  const saved = (data?.home ?? []).filter((x): x is HomeItem => Object.hasOwn(HOME_NAME, x.id));
  const rest = (Object.keys(HOME_NAME) as HomeId[]).filter((id) => !saved.some((x) => x.id === id));
  return [...saved, ...rest.map((id) => ({ id }))];
}

export const toggleHome = (data: FinanceData, id: HomeId): FinanceData =>
  ({ ...data, home: homeItems(data).map((x) => (x.id === id ? { id, hidden: !x.hidden } : x)) });

/** Đưa một mục tới vị trí `to`, đếm từ 0. */
export function moveHome(data: FinanceData, id: HomeId, to: number): FinanceData {
  const items = homeItems(data);
  const home = items.filter((x) => x.id !== id);
  home.splice(Math.max(0, to), 0, items.find((x) => x.id === id)!);
  return { ...data, home };
}
