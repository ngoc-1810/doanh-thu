import { StyleSheet, Text, View } from 'react-native';

import { useFinance } from '../finance/FinanceContext';
import { throwAway, type FinanceData, type TaskKind } from '../finance/model';
import { Press } from '../motion';
import { useColors } from '../theme';
import type { IconName } from '../ui';

/** Các nhóm có sẵn. Mã lưu trong máy, nên chỉ thêm chứ không đổi mã cũ. */
const KINDS: TaskKind[] = [
  { id: 'hoc', name: 'Học tập', color: '#2F80ED' },
  { id: 'lam', name: 'Công việc', color: '#D9822B' },
  { id: 'nha', name: 'Gia đình', color: '#2E9E5B' },
  { id: 'rieng', name: 'Cá nhân', color: '#C2479B' },
];

/** Đủ rõ trên cả nền sáng và nền tối. Không có đỏ, vì đỏ dành cho cảnh báo. */
export const KIND_COLORS = {
  '#2F80ED': 'Xanh dương', '#D9822B': 'Cam', '#2E9E5B': 'Xanh lá', '#C2479B': 'Hồng',
  '#8A63D2': 'Tím', '#1C9AA0': 'Xanh ngọc', '#A0742B': 'Nâu', '#74828F': 'Xám',
};

const ICONS: Record<string, IconName> = { hoc: 'school', lam: 'briefcase', nha: 'home', rieng: 'account' };
export const kindIcon = (id: string): IconName => ICONS[id] ?? 'tag';

export const kindsOf = (data: Pick<FinanceData, 'taskKinds'> | null | undefined) => data?.taskKinds ?? KINDS;
export const useKinds = () => kindsOf(useFinance().data);
/** Nhóm đã xoá thì việc thành chưa xếp nhóm. */
export const kindOf = (kinds: TaskKind[], id: string | undefined) => kinds.find((k) => k.id === id);

/** Thêm nhóm mới, hoặc sửa nhóm trùng mã. */
export function saveKind(data: FinanceData, kind: TaskKind): FinanceData {
  const name = kind.name.trim().normalize('NFC');
  const kinds = kindsOf(data);
  if (!name) throw new Error('Hãy nhập tên nhóm.');
  if (kinds.some((k) => k.id !== kind.id && k.name.toLowerCase() === name.toLowerCase())) throw new Error(`Nhóm "${name}" đã có rồi.`);
  const next = { ...kind, name };
  return { ...data, taskKinds: kindOf(kinds, kind.id) ? kinds.map((k) => (k.id === kind.id ? next : k)) : [...kinds, next] };
}

export function removeKind(data: FinanceData, id: string): FinanceData {
  const gone = kindsOf(data).filter((k) => k.id === id);
  return throwAway({ ...data, taskKinds: kindsOf(data).filter((k) => k.id !== id) }, ...gone.map((item) => ({ type: 'kind' as const, item })));
}

/** Chọn một nhóm; chạm lại nhóm đang chọn để bỏ chọn. */
export function KindPicker({ value = '', onChange }: { value?: string; onChange: (id: string) => void }) {
  const c = useColors();
  const kinds = useKinds();
  return (
    <View style={styles.list}>
      {kinds.map((k) => {
        const checked = k.id === value;
        return (
          <Press
            key={k.id}
            accessibilityRole="checkbox"
            aria-checked={checked}
            accessibilityLabel={k.name}
            onPress={() => onChange(checked ? '' : k.id)}
            style={[styles.chip, { backgroundColor: c.field, borderColor: checked ? k.color : c.field }]}
          >
            <View style={[styles.dot, { backgroundColor: k.color }]} />
            <Text style={{ fontSize: 14, fontWeight: checked ? '700' : '500', color: c.text }}>{k.name}</Text>
          </Press>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, borderRadius: 22, borderWidth: 2, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
