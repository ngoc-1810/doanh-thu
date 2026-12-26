import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useColors } from '../theme';
import { Card, IconButton, SectionTitle, Sheet } from '../ui';
import { addDays, occurrencesOn, toDate, type Day, type Occurrence, type Task } from './model';

export const WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
const short = (day: Day) => day.slice(5).split('-').reverse().join('/');

/** Việc của cả tuần, chia theo ngày như thời khoá biểu. `children` là form sửa việc, như trong TaskList. */
export function WeekSheet(props: {
  tasks: Task[]; day: Day; today: Day; weekStart?: number; row: (o: Occurrence, i: number, list: Occurrence[]) => ReactNode;
  onClose: () => void; children: ReactNode;
}) {
  const c = useColors();
  const { weekStart = 1, today } = props;
  const [first, setFirst] = useState(() => addDays(props.day, -((toDate(props.day).getDay() - weekStart + 7) % 7)));
  const days = Array.from({ length: 7 }, (_, i) => addDays(first, i));
  const busy = days.map((day) => ({ day, list: occurrencesOn(props.tasks, day) })).filter((x) => x.list.length > 0);
  return (
    <Sheet title="Lịch tuần" closeLabel="Đóng" onClose={props.onClose}>
      <View style={styles.head}>
        <IconButton icon="chevron-left" label="Tuần trước" onPress={() => setFirst(addDays(first, -7))} />
        <View style={styles.title}>
          <Text accessibilityLiveRegion="polite" style={{ fontSize: 18, fontWeight: '700', color: c.text }}>
            {short(first)} đến {short(days[6])}
          </Text>
          {days.includes(today) && <Text style={{ fontSize: 14, color: c.muted }}>Tuần này</Text>}
        </View>
        <IconButton icon="chevron-right" label="Tuần sau" onPress={() => setFirst(addDays(first, 7))} />
      </View>
      {busy.length === 0 && <Text style={[styles.empty, { color: c.muted }]}>Tuần này chưa có việc nào.</Text>}
      {busy.map(({ day, list }) => (
        <View key={day}>
          <SectionTitle title={`${WEEKDAYS[toDate(day).getDay()]}, ${short(day)}${day === today ? ' · Hôm nay' : ''}`} />
          <Card>{list.map(props.row)}</Card>
        </View>
      ))}
      {props.children}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { alignItems: 'center', minHeight: 44, justifyContent: 'center' },
  empty: { fontSize: 14, textAlign: 'center', paddingVertical: 20 },
});
