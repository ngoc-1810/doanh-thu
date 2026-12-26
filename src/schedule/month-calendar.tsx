import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { runOnJS } from 'react-native-reanimated';

import { useAppear } from '../motion';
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

  const swipe = usePanGesture({
    hitSlop: { left: -40 }, // mép trái dành cho vuốt quay lại trang trước
    activeOffsetX: [-20, 20],
    failOffsetY: [-15, 15],
    onDeactivate: (e) => {
      'worklet';
      if (Math.abs(e.translationX) > 50) runOnJS(move)(e.translationX < 0 ? 1 : -1);
    },
  });
  const appear = useAppear();

  return (
    <Card>
      <View style={styles.header}>
        <IconButton icon="chevron-left" label="Tháng trước" onPress={() => move(-1)} />
        <Text accessibilityRole="header" style={[styles.month, { color: c.text }]}>
          Tháng {number}/{year}
        </Text>
        <IconButton icon="chevron-right" label="Tháng sau" onPress={() => move(1)} />
      </View>
      <GestureDetector gesture={swipe}>
        <Animated.View key={month} style={[styles.grid, appear]}>
          {[...NAMES.slice(weekStart), ...NAMES.slice(0, weekStart)].map((name) => (
            <Text key={name} style={[styles.cell, styles.weekday, { color: name === 'CN' ? c.accent : c.muted }]}>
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
                style={[styles.cell, styles.day, selected && { backgroundColor: c.tint }, !d.startsWith(month) && styles.outside]}
              >
                <View style={[styles.number, selected ? c.fill : d === today && { borderWidth: 2, borderColor: c.accent }]}>
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: selected || d === today ? '800' : '500',
                      color: selected
                        ? c.onAccent
                        : d === today
                          ? c.accent
                          : c.text,
                    }}
                  >
                    {number}
                  </Text>
                </View>
                {marked?.view}
              </Pressable>
            );
          })}
        </Animated.View>
      </GestureDetector>
    </Card>
  );
}

/** Một phần bảy bề ngang, cắt bớt số lẻ: iPhone cộng bảy cột lẻ thành quá 100% một chút nên đẩy Chủ nhật xuống dòng. */
export const WEEK_CELL = '14.28%';

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  month: { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  cell: { width: WEEK_CELL },
  weekday: { textAlign: 'center', fontSize: 12, fontWeight: '700', paddingBottom: 6 },
  day: { minHeight: 58, paddingVertical: 3, alignItems: 'center', gap: 2, borderRadius: 16, borderCurve: 'continuous' },
  outside: { opacity: 0.35 },
  number: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
