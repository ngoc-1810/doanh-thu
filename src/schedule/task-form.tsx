import { useState } from 'react';
import { StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { useColors } from '../theme';
import { Card, Divider, ErrorText, Sheet, TextButton } from '../ui';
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
  const c = useColors();
  const [task, setTask] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const text = { color: c.text, fontSize: 16 };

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
    <Sheet title={onDelete ? 'Sửa việc' : 'Thêm việc'} closeLabel="Huỷ" onClose={onClose} onSave={save} busy={busy}>
      <Card>
        <TextInput
          accessibilityLabel="Tên việc"
          placeholder="Tên việc, ví dụ: Uống sữa"
          placeholderTextColor={c.muted}
          autoFocus={!onDelete}
          value={task.title}
          onChangeText={(title) => edit({ title })}
          style={[text, styles.input]}
        />
      </Card>
      <Card>
        {(['date', 'time'] as const).map((mode) => (
          <View key={mode}>
            <View style={styles.row}>
              <Text style={text}>{mode === 'time' ? 'Giờ' : task.repeat === 'daily' ? 'Bắt đầu từ ngày' : 'Ngày'}</Text>
              <DateField
                mode={mode}
                day={task.day}
                time={task.time}
                onDay={(day) => edit({ day })}
                onTime={(time) => edit({ time })}
              />
            </View>
            <Divider />
          </View>
        ))}
        <View style={styles.row}>
          <Text style={text}>Lặp lại hằng ngày</Text>
          <Switch
            accessibilityLabel="Lặp lại hằng ngày"
            trackColor={{ true: c.accent }}
            value={task.repeat === 'daily'}
            onValueChange={(on) => edit({ repeat: on ? 'daily' : 'none' })}
          />
        </View>
      </Card>
      <ErrorText>{error}</ErrorText>
      {onDelete && (
        <View style={{ alignItems: 'center' }}>
          <TextButton
            danger
            disabled={busy}
            onPress={() => (confirming ? run(onDelete) : setConfirming(true))}
            label={
              !confirming
                ? 'Xóa việc'
                : initial.repeat === 'daily'
                  ? 'Bấm lần nữa để xóa việc này ở mọi ngày'
                  : 'Bấm lần nữa để xóa'
            }
          />
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 56, gap: 12 },
  input: { minHeight: 50 },
});
