import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { useFinance } from '../finance/FinanceContext';
import { newId, type TaskKind } from '../finance/model';
import { useColors } from '../theme';
import { Button, Card, ColorPicker, Divider, ErrorText, Row, TextButton } from '../ui';
import { KIND_COLORS, kindIcon, removeKind, saveKind, useKinds } from './kinds';

/** Các nhóm việc của Lịch: thêm, đổi tên, đổi màu, xoá. */
export function KindsCard() {
  const kinds = useKinds();
  const [editing, setEditing] = useState<TaskKind | null>(null);
  const stop = () => setEditing(null);
  const colors = Object.keys(KIND_COLORS);
  const add = () =>
    setEditing({ id: newId(), name: '', color: colors.find((x) => !kinds.some((k) => k.color === x)) ?? colors[0] });
  const isNew = editing && !kinds.some((k) => k.id === editing.id);
  return (
    <View style={{ gap: 12 }}>
      {isNew && <Card><Editor kind={editing} isNew onDone={stop} /></Card>}
      {!editing && <Button soft icon="plus" label="Thêm nhóm" onPress={add} />}
      {kinds.length > 0 && (
        <Card>
          {kinds.map((k, i) => (
            <View key={k.id}>
              {i > 0 && <Divider />}
              {editing?.id === k.id ? (
                <Editor kind={k} onDone={stop} />
              ) : (
                // Đang sửa dở thì phải Lưu hoặc Huỷ trước, để không mất phần đang nhập.
                <Row label={k.name} icon={kindIcon(k.id)} color={k.color} onPress={() => !editing && setEditing(k)} />
              )}
            </View>
          ))}
        </Card>
      )}
    </View>
  );
}

function Editor({ kind, isNew, onDone }: { kind: TaskKind; isNew?: boolean; onDone: () => void }) {
  const c = useColors();
  const { update } = useFinance();
  const [name, setName] = useState(kind.name);
  const [color, setColor] = useState(kind.color);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    try {
      update((d) => saveKind(d, { id: kind.id, name, color }));
      onDone();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <View style={styles.editor}>
      <TextInput
        style={[styles.input, { backgroundColor: c.background, color: c.text }]}
        accessibilityLabel="Tên nhóm"
        placeholder="Tên nhóm, ví dụ Kinh tế vĩ mô"
        placeholderTextColor={c.muted}
        value={name}
        onChangeText={(text) => {
          setName(text);
          setError(null);
        }}
        onSubmitEditing={save}
        maxLength={30}
        autoFocus={isNew}
      />
      <ColorPicker<string> colors={KIND_COLORS} value={color} onChange={setColor} />
      <ErrorText>{error}</ErrorText>
      {confirming && <Text style={{ fontSize: 14, color: c.text }}>Xoá nhóm này? Các việc trong nhóm vẫn giữ nguyên.</Text>}
      <Button label="Lưu nhóm" onPress={save} />
      <View style={styles.actions}>
        <TextButton label="Huỷ" onPress={onDone} />
        {!isNew && (
          <TextButton
            danger
            label={confirming ? 'Xoá hẳn' : 'Xoá nhóm'}
            onPress={() => {
              if (!confirming) return setConfirming(true);
              update((d) => removeKind(d, kind.id));
              onDone();
            }}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  editor: { paddingVertical: 12, gap: 12 },
  input: { minHeight: 48, borderRadius: 10, paddingHorizontal: 14, fontSize: 16 },
  actions: { flexDirection: 'row', justifyContent: 'center', gap: 24 },
});
