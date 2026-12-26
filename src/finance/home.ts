import type { FinanceData } from './model';

/** Các mục ở Trang chủ, theo thứ tự có sẵn. Thẻ tổng tiền luôn hiện nên không nằm ở đây. */
export const HOME_NAME = {
  tasks: 'Lịch đã hẹn', countdown: 'Đếm ngược', week: 'Chi tuần này', upcoming: 'Sắp tới', recent: 'Vừa ghi',
  shopping: 'Cần mua',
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

export function moveHomeUp(data: FinanceData, id: HomeId): FinanceData {
  const home = homeItems(data);
  const i = home.findIndex((x) => x.id === id);
  if (i > 0) [home[i - 1], home[i]] = [home[i], home[i - 1]];
  return { ...data, home };
}
