import { useState, type ReactNode } from 'react';
import { Text, TextInput, View } from 'react-native';

import { useColors } from '../theme';
import { Card, Divider, Row, Sheet } from '../ui';
import { kindIcon, KindPicker, kindOf, useKinds } from './kinds';
import { findTasks, nextOccurrence, type Task } from './model';

const short = (day: string) => day.split('-').reverse().join('/');

/** Mọi việc đã đặt, tìm theo tên, ghi chú hoặc nhóm. `children` là form sửa việc, phải nằm trong màn hình này thì iPhone mới mở được. */
export function TaskList(props: { tasks: Task[]; now: Date; onPick: (task: Task) => void; onClose: () => void; children: ReactNode }) {
  const c = useColors();
  const kinds = useKinds();
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('');
  const found = findTasks(props.tasks, query, kind)
    .map((task) => ({ task, next: nextOccurrence(task, props.now)?.day }))
    // Việc sắp tới đứng trước, gần nhất đầu tiên; việc đã qua xếp sau, mới nhất đầu tiên.
    .sort((a, b) => (a.next && b.next ? a.next.localeCompare(b.next) : a.next ? -1 : b.next ? 1 : b.task.day.localeCompare(a.task.day)));
  return (
    <Sheet title="Mọi việc" closeLabel="Đóng" onClose={props.onClose}>
      <TextInput
        style={{ minHeight: 48, borderRadius: 10, paddingHorizontal: 14, fontSize: 16, backgroundColor: c.card, color: c.text }}
        accessibilityLabel="Tìm việc"
        placeholder="Tìm theo tên hoặc ghi chú"
        placeholderTextColor={c.muted}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
      />
      <KindPicker value={kind} onChange={setKind} />
      <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: c.muted }}>
        {found.length > 0 ? `${found.length} việc` : 'Không có việc nào.'}
      </Text>
      {found.length > 0 && (
        <Card>
          {found.map(({ task, next }, i) => (
            <View key={task.id}>
              {i > 0 && <Divider />}
              <Row
                label={task.title}
                icon={kindOf(kinds, task.kind) ? kindIcon(task.kind!) : 'calendar-check'}
                color={kindOf(kinds, task.kind)?.color ?? '#4F6470'}
                value={
                  next ? short(next)
                    : task.repeat !== 'none' ? 'Đã hết lặp'
                      : task.doneDays.includes(task.day) ? 'Đã xong' : `Quá hẹn ${short(task.day)}`
                }
                onPress={() => props.onPick(task)}
              />
            </View>
          ))}
        </Card>
      )}
      {props.children}
    </Sheet>
  );
}
