import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Press } from './motion';
import { useColors } from './theme';
import { Card, Divider, Icon, IconButton, TextButton } from './ui';

type Props = {
  /** Tên ô nhập cho trình đọc màn hình và chữ mờ trong ô. */
  label: string;
  placeholder: string;
  /** Chữ đang gõ, màn hình ngoài giữ để không mất khi bấm Lưu. */
  text: string;
  onText: (text: string) => void;
  onAdd: () => void;
  items: { name: string; done: boolean }[];
  /** Không có thì chỉ hiện tên, không tích được. */
  onToggle?: (index: number) => void;
  onRemove: (index: number) => void;
};

/** Danh sách tích: ô thêm ở trên, mỗi dòng tích hoặc bỏ được. */
export function CheckList({ label, placeholder, text, onText, onAdd, items, onToggle, onRemove }: Props) {
  const c = useColors();
  return (
    <Card>
      <View style={styles.row}>
        <TextInput
          style={[styles.flex, styles.input, { color: c.text }]}
          accessibilityLabel={label}
          placeholder={placeholder}
          placeholderTextColor={c.muted}
          value={text}
          onChangeText={onText}
          onSubmitEditing={onAdd}
          submitBehavior="submit" // giữ bàn phím để nhập tiếp dòng sau
          maxLength={40}
        />
        <TextButton label="Thêm" onPress={onAdd} disabled={!text.trim()} />
      </View>
      {items.map((x, i) => (
        <View key={i}>
          <Divider />
          <View style={styles.row}>
            {onToggle ? (
              <Press
                accessibilityRole="checkbox"
                aria-checked={x.done}
                accessibilityLabel={x.name}
                onPress={() => onToggle(i)}
                style={[styles.row, styles.flex]}
              >
                <View style={[styles.circle, { borderColor: x.done ? c.accent : c.muted }, x.done && { backgroundColor: c.accent }]}>
                  {x.done && <Icon name="check" color={c.onAccent} size={20} />}
                </View>
                <Text style={[styles.flex, { fontSize: 16, color: x.done ? c.muted : c.text }, x.done && styles.done]}>{x.name}</Text>
              </Press>
            ) : (
              <Text style={[styles.flex, { fontSize: 16, color: c.text }]}>{x.name}</Text>
            )}
            <IconButton icon="close" label={`Bỏ ${x.name}`} onPress={() => onRemove(i)} />
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50 },
  input: { fontSize: 16, minHeight: 50 },
  circle: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  done: { textDecorationLine: 'line-through' },
});
