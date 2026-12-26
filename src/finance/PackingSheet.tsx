import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Press } from '../motion';
import { useColors } from '../theme';
import { Button, Card, Divider, Icon, IconButton, Sheet, TextButton } from '../ui';
import { useFinance } from './FinanceContext';
import { newId, type Event, type PackItem } from './model';
import { editEvent } from './trip';

const USUAL = ['Giấy tờ tuỳ thân', 'Tiền mặt', 'Sạc điện thoại', 'Quần áo', 'Bàn chải, kem đánh răng', 'Thuốc'];

/** Danh sách đồ cần mang, mỗi thay đổi được lưu ngay. */
export function PackingSheet({ event, onClose }: { event: Event; onClose: () => void }) {
  const c = useColors();
  const { update } = useFinance();
  const [name, setName] = useState('');
  const packing = event.packing ?? [];
  const change = (next: (list: PackItem[]) => PackItem[]) =>
    update((d) => editEvent(d, event.id, (e) => ({ packing: next(e.packing ?? []) })));
  const add = () => {
    const text = name.trim().normalize('NFC');
    if (!text) return;
    change((list) => [...list, { id: newId(), name: text }]);
    setName('');
  };

  return (
    <Sheet title="Đồ cần mang" closeLabel="Đóng" onClose={onClose}>
      <Card>
        <View style={styles.row}>
          <TextInput
            style={[styles.flex, styles.input, { color: c.text }]}
            accessibilityLabel="Tên món đồ"
            placeholder="Thêm món đồ"
            placeholderTextColor={c.muted}
            value={name}
            onChangeText={setName}
            onSubmitEditing={add}
            submitBehavior="submit" // giữ bàn phím để nhập tiếp món sau
            maxLength={40}
          />
          <TextButton label="Thêm" onPress={add} disabled={!name.trim()} />
        </View>
        {packing.map((x) => (
          <View key={x.id}>
            <Divider />
            <View style={styles.row}>
              <Press
                accessibilityRole="checkbox"
                aria-checked={!!x.done}
                accessibilityLabel={x.name}
                onPress={() => change((list) => list.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)))}
                style={[styles.row, styles.flex]}
              >
                <View style={[styles.circle, { borderColor: x.done ? c.accent : c.muted }, x.done && { backgroundColor: c.accent }]}>
                  {x.done && <Icon name="check" color={c.onAccent} size={20} />}
                </View>
                <Text style={[styles.flex, { fontSize: 16, color: x.done ? c.muted : c.text }, x.done && styles.done]}>{x.name}</Text>
              </Press>
              <IconButton icon="close" label={`Bỏ ${x.name}`} onPress={() => change((list) => list.filter((y) => y.id !== x.id))} />
            </View>
          </View>
        ))}
      </Card>
      {packing.length === 0 && (
        <Button soft icon="plus" label="Thêm đồ thường mang" onPress={() => change(() => USUAL.map((x) => ({ id: newId(), name: x })))} />
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50 },
  input: { fontSize: 16, minHeight: 50 },
  circle: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  done: { textDecorationLine: 'line-through' },
});
