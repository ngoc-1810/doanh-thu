import { StyleSheet, Text, View } from 'react-native';

import { Press } from '../motion';
import { useColors } from '../theme';
import type { IconName } from '../ui';

/** Nhóm việc. Mã lưu trong máy, nên chỉ thêm chứ không đổi mã cũ. Màu đủ rõ trên cả nền sáng và nền tối. */
export const KINDS: { id: string; name: string; color: string; icon: IconName }[] = [
  { id: 'hoc', name: 'Học tập', color: '#2F80ED', icon: 'school' },
  { id: 'lam', name: 'Công việc', color: '#D9822B', icon: 'briefcase' },
  { id: 'nha', name: 'Gia đình', color: '#2E9E5B', icon: 'home' },
  { id: 'rieng', name: 'Cá nhân', color: '#C2479B', icon: 'account' },
];

export const kindOf = (id: string | undefined) => KINDS.find((k) => k.id === id);

/** Chọn một nhóm; chạm lại nhóm đang chọn để bỏ chọn. */
export function KindPicker({ value = '', onChange }: { value?: string; onChange: (id: string) => void }) {
  const c = useColors();
  return (
    <View style={styles.list}>
      {KINDS.map((k) => {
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
