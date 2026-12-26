import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useColors } from '../theme';
import { Card, IconButton } from '../ui';
import { monthGrid, toDate, toDay, type Day } from './model';

const NAMES = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

type Mark = { label: string; view: ReactNode } | null; // label cho trình đọc màn hình, view hiện dưới số ngày
type Props = { mark: (day: Day) => Mark; day: Day; today: Day; onPick: (day: Day) => void; weekStart?: number };

export function MonthCalendar({ mark, day, today, onPick, weekStart = 1 }: Props) {
  const c = useColors();
  const month = day.slice(0, 7);
  const [year, number] = month.split('-').map(Number);

  // Sang tháng khác thì chọn ngày 1, riêng tháng này thì chọn hôm nay.
  const move = (offset: number) => {
    const first = toDate(`${month}-01`);
    first.setMonth(first.getMonth() + offset);
    const target = toDay(first);
    onPick(target.slice(0, 7) === today.slice(0, 7) ? today : target);
  };

  return (
    <Card>
      <View style={styles.header}>
        <IconButton icon="chevron-left" label="Tháng trước" onPress={() => move(-1)} />
        <Text accessibilityRole="header" style={[styles.month, { color: c.text }]}>
          Tháng {number}/{year}
        </Text>
        <IconButton icon="chevron-right" label="Tháng sau" onPress={() => move(1)} />
      </View>
      <View style={styles.grid}>
        {[...NAMES.slice(weekStart), ...NAMES.slice(0, weekStart)].map((name) => (
          <Text key={name} style={[styles.cell, styles.weekday, { color: c.muted }]}>
            {name}
          </Text>
        ))}
        {monthGrid(day, weekStart).map((d) => {
          const marked = mark(d);
          const selected = d === day;
          const number = Number(d.slice(8));
          return (
            <Pressable
              key={d}
              accessibilityRole="button"
              accessibilityLabel={`Ngày ${number}/${Number(d.slice(5, 7))}${marked ? `, ${marked.label}` : ''}`}
              accessibilityState={{ selected }}
              onPress={() => onPick(d)}
              style={[styles.cell, styles.day]}
            >
              <View style={[styles.number, selected && { backgroundColor: c.accent }]}>
                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: selected || d === today ? '700' : '500',
                    color: selected
                      ? c.onAccent
                      : d === today
                        ? c.accent
                        : d.startsWith(month)
                          ? c.text
                          : c.muted,
                  }}
                >
                  {number}
                </Text>
              </View>
              {marked?.view}
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  month: { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  cell: { width: `${100 / 7}%` },
  weekday: { textAlign: 'center', fontSize: 14, paddingBottom: 4 },
  day: { minHeight: 46, alignItems: 'center', gap: 3 },
  number: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
