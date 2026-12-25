import type { IconName } from '../ui';
import type { Category } from './model';

/** Biểu tượng để chọn cho khoản nhỏ, kèm tên cho trình đọc màn hình. */
export const CATEGORY_ICONS = {
  'baby-bottle': 'Sữa', dumbbell: 'Thể thao', 'silverware-fork-knife': 'Dao nĩa', food: 'Đồ ăn', coffee: 'Cà phê', cart: 'Mua sắm',
  bus: 'Đi lại', 'gas-station': 'Xăng', home: 'Nhà ở', 'lightning-bolt': 'Điện', water: 'Nước',
  wifi: 'Internet', phone: 'Điện thoại', school: 'Học tập', 'medical-bag': 'Túi y tế', pill: 'Thuốc', lipstick: 'Mỹ phẩm',
  'spray-bottle': 'Đồ dùng', 'glass-cocktail': 'Giao lưu',
  'tshirt-crew': 'Quần áo', gift: 'Quà tặng', gamepad: 'Giải trí',
  briefcase: 'Công việc', trophy: 'Thưởng', store: 'Bán hàng', percent: 'Tiền lãi', shape: 'Khác',
} satisfies Partial<Record<IconName, string>>;
export type CategoryIcon = keyof typeof CATEGORY_ICONS;

export const CATEGORY_COLORS = {
  '#1B6CB0': 'Xanh dương', '#1E7A3C': 'Xanh lá', '#A65A00': 'Vàng nâu', '#A8432F': 'Đỏ gạch',
  '#B0306A': 'Hồng', '#6A4BB0': 'Tím', '#4F6470': 'Xám',
};

export type CategoryLook = { icon: CategoryIcon; color: string };

const OTHER: CategoryLook = { icon: 'shape', color: '#4F6470' };
const BY_ID: Record<string, CategoryLook> = {
  sua: { icon: 'baby-bottle', color: '#1B6CB0' },
  'the-thao': { icon: 'dumbbell', color: '#A8432F' },
};

export function lookOf(category: Category | undefined): CategoryLook {
  const base = BY_ID[category?.id ?? ''] ?? OTHER;
  const { icon, color } = category ?? {};
  return {
    icon: icon && Object.hasOwn(CATEGORY_ICONS, icon) ? (icon as CategoryIcon) : base.icon,
    color: color && Object.hasOwn(CATEGORY_COLORS, color) ? color : base.color,
  };
}
