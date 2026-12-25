import { useTheme } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DateField } from './date-field';
import { validateTask } from './model';
import type { TaskInput } from './store';

type Props = {
  initial: TaskInput;
  /** Có khi đang sửa việc cũ, không có khi thêm mới. */
  onDelete?: () => Promise<void>;
  onSave: (input: TaskInput) => Promise<void>;
  onClose: () => void;
};

export function TaskForm({ initial, onDelete, onSave, onClose }: Props) {
  const { colors } = useTheme();
  const [task, setTask] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const text = { color: colors.text, fontSize: 16 };

  const edit = (change: Partial<TaskInput>) => {
    setTask({ ...task, ...change });
    setError(null);
  };
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch {
      setError('Chưa thực hiện được. Hãy thử lại.');
      setBusy(false);
    }
  };
  const save = () => {
    const problem = validateTask(task);
    if (problem) setError(problem);
    else run(() => onSave(task));
  };

  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.bar}>
            <Pressable accessibilityRole="button" style={styles.barButton} onPress={onClose}>
              <Text style={{ color: colors.primary, fontSize: 16 }}>Hủy</Text>
            </Pressable>
            <Text style={[text, { fontWeight: '600' }]}>{onDelete ? 'Sửa việc' : 'Thêm việc'}</Text>
            <Pressable accessibilityRole="button" style={styles.barButton} disabled={busy} onPress={save}>
              <Text style={{ color: colors.primary, fontSize: 16, fontWeight: '600' }}>Lưu</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
            <TextInput
              accessibilityLabel="Tên việc"
              placeholder="Tên việc, ví dụ: Uống sữa"
              placeholderTextColor="#8a8a8e"
              autoFocus={!onDelete}
              value={task.title}
              onChangeText={(title) => edit({ title })}
              style={[text, styles.input, { borderColor: colors.border }]}
            />
            {(['date', 'time'] as const).map((mode) => (
              <View key={mode} style={styles.row}>
                <Text style={text}>{mode === 'time' ? 'Giờ' : task.repeat === 'daily' ? 'Bắt đầu từ ngày' : 'Ngày'}</Text>
                <DateField
                  mode={mode}
                  day={task.day}
                  time={task.time}
                  onDay={(day) => edit({ day })}
                  onTime={(time) => edit({ time })}
                />
              </View>
            ))}
            <View style={styles.row}>
              <Text style={text}>Lặp lại hằng ngày</Text>
              <Switch
                accessibilityLabel="Lặp lại hằng ngày"
                value={task.repeat === 'daily'}
                onValueChange={(on) => edit({ repeat: on ? 'daily' : 'none' })}
              />
            </View>
            {error && (
              <Text accessibilityRole="alert" style={styles.danger}>
                {error}
              </Text>
            )}
            {onDelete && (
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                style={styles.delete}
                onPress={() => (confirming ? run(onDelete) : setConfirming(true))}>
                <Text style={styles.danger}>
                  {!confirming
                    ? 'Xóa việc'
                    : initial.repeat === 'daily'
                      ? 'Bấm lần nữa để xóa việc này ở mọi ngày'
                      : 'Bấm lần nữa để xóa'}
                </Text>
              </Pressable>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 8 },
  barButton: { padding: 12, minHeight: 44, minWidth: 44 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44, gap: 12 },
  input: { borderWidth: 1, borderRadius: 8, padding: 12 },
  delete: { alignItems: 'center', padding: 12, minHeight: 44 },
  danger: { color: '#d70015', fontSize: 16 },
});
