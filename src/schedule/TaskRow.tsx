import { StyleSheet, Text, View } from 'react-native';

import { Press } from '../motion';
import { useColors } from '../theme';
import { Icon } from '../ui';
import { kindOf, useKinds } from './kinds';
import { repeatName, stepDone, stepsOf, type Day, type Occurrence } from './model';

/** Một việc: ô tích, tên và giờ. Việc không thuộc ngày `day` thì hiện thêm ngày. */
export function TaskRow(props: { o: Occurrence; day: Day; now: Date; clash?: boolean; onToggle: () => void; onPress: () => void }) {
  const c = useColors();
  const { o } = props;
  const kind = kindOf(useKinds(), o.task.kind);
  const until = o.task.until && ` đến ${o.task.until.split('-').reverse().join('/')}`;
  const steps = stepsOf(o.task.steps);
  const progress = steps.length > 0 && `Bước ${steps.filter((s) => stepDone(o.task, s, o.day)).length}/${steps.length}`;
  const alert = props.clash && 'Trùng giờ';
  const isLate = !o.done && o.at <= props.now;
  return (
    <View style={styles.row}>
      <Press
        accessibilityRole="checkbox"
        aria-checked={o.done}
        accessibilityLabel={`Hoàn thành: ${o.task.title}`}
        style={styles.check}
        onPress={props.onToggle}>
        <View style={[styles.circle, o.done ? { backgroundColor: c.accent, borderColor: c.accent } : { borderColor: c.muted }]}>
          {o.done && <Icon name="check" color={c.onAccent} size={20} />}
        </View>
      </Press>
      <Press accessibilityRole="button" accessibilityHint="Sửa việc" style={styles.body} onPress={props.onPress}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: o.done ? c.muted : c.text }, o.done && styles.done]}>{o.task.title}</Text>
          {!!o.task.note && (
            <Text numberOfLines={2} style={{ fontSize: 14, color: c.muted }}>{o.task.note}</Text>
          )}
          {(isLate || alert || kind || progress || o.task.repeat !== 'none') && (
            <Text style={{ fontSize: 14, color: isLate || alert ? c.danger : c.muted }}>
              {kind && <Text style={{ color: kind.color }}>● </Text>}
              {[kind?.name, o.task.repeat !== 'none' && repeatName(o.task.repeat) + (until || ''), progress, alert, isLate && 'Đã đến giờ'].filter(Boolean).join(' · ')}
            </Text>
          )}
        </View>
        <Text style={[styles.time, { color: isLate ? c.danger : c.text }]}>
          {o.day !== props.day && `${o.day.split('-').reverse().slice(0, 2).join('/')} · `}
          {o.task.time}
          {!!o.task.end && <Text style={styles.end}>{`\n${o.task.end}`}</Text>}
        </Text>
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', marginLeft: -8 },
  check: { width: 48, minHeight: 60, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 },
  title: { fontSize: 16, fontWeight: '600' },
  done: { textDecorationLine: 'line-through' },
  end: { fontSize: 14, fontWeight: '400' },
  time: { textAlign: 'right', fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
