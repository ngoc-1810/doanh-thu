import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Press } from '../motion';
import { useColors } from '../theme';
import { CARD_RADIUS, IconButton, Sheet } from '../ui';
import { festivalsOn } from './lunar';
import { WEEK_CELL } from './month-calendar';
import { monthGrid, occurrencesOn, type Day, type Task } from './model';

/** Cả năm trên một trang. Ngày có việc được tô nền, ngày lễ đậm màu. Chạm một tháng thì mở tháng đó. */
export function YearSheet(props: { tasks: Task[]; day: Day; today: Day; weekStart?: number; onPick: (day: Day) => void; onClose: () => void }) {
  const c = useColors();
  const { tasks, today } = props;
  const [year, setYear] = useState(Number(props.day.slice(0, 4)));
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
  return (
    <Sheet title="Lịch năm" onClose={props.onClose}>
      <View style={styles.head}>
        <IconButton icon="chevron-left" label="Năm trước" onPress={() => setYear(year - 1)} />
        <Text accessibilityLiveRegion="polite" style={{ fontSize: 26, fontWeight: '800', color: c.text }}>{year}</Text>
        <IconButton icon="chevron-right" label="Năm sau" onPress={() => setYear(year + 1)} />
      </View>
      <View style={styles.months}>
        {months.map((month, i) => {
          const days = monthGrid(`${month}-01`, props.weekStart);
          const works = new Set(days.filter((d) => d.startsWith(month) && occurrencesOn(tasks, d).length > 0));
          const current = today.startsWith(month);
          return (
            <Press
              key={month}
              accessibilityRole="button"
              accessibilityLabel={`Tháng ${i + 1}${works.size ? `, ${works.size} ngày có việc` : ''}`}
              onPress={() => props.onPick(current ? today : `${month}-01`)}
              style={[styles.month, c.panel]}
            >
              <Text style={{ fontSize: 16, fontWeight: '700', color: current ? c.accent : c.text }}>Tháng {i + 1}</Text>
              <View style={styles.grid}>
                {days.map((d) => {
                  if (!d.startsWith(month)) return <View key={d} style={styles.cell} />;
                  const strong = d === today || festivalsOn(d).length > 0;
                  return (
                    <View key={d} style={styles.cell}>
                      <View style={[styles.number, works.has(d) && { backgroundColor: c.tint }, d === today && { backgroundColor: c.accent }]}>
                        <Text
                          maxFontSizeMultiplier={1}
                          style={{ fontSize: 12, fontWeight: strong ? '700' : '400', color: d === today ? c.onAccent : strong ? c.accent : c.text }}
                        >
                          {Number(d.slice(8))}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            </Press>
          );
        })}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  months: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  month: { flexBasis: '47%', flexGrow: 1, borderRadius: CARD_RADIUS, borderCurve: 'continuous', padding: 10, gap: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: WEEK_CELL, height: 24, alignItems: 'center', justifyContent: 'center' },
  number: { width: 21, height: 21, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
