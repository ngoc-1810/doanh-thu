import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { formatDate, formatVnd } from '../finance/model';
import { useDuration } from '../motion';
import { useColors } from '../theme';
import { isMonthly, type PeriodKind } from './period';
import type { SpendingBar } from './summary';

const HEIGHT = 120;
const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

/** Biểu đồ cột tổng chi, thêm cột tiền thu khi xem theo tháng. Chạm một cột để xem số tiền; lúc đầu hiện cột cao nhất. */
export function SpendingChart({ bars, kind }: { bars: SpendingBar[]; kind: PeriodKind }) {
  const c = useColors();
  const [picked, setPicked] = useState<string | null>(null);
  const highest = bars.reduce((a, b) => (b.amount > a.amount ? b : a));
  const chosen = bars.find((b) => b.from === picked) ?? highest;
  const monthly = isMonthly(kind);
  // Cột theo ngày không vẽ tiền thu, vì ngày nhận lương làm các cột chi thấp sát đáy.
  const paired = monthly && bars.some((b) => b.income > 0);
  const top = Math.max(...bars.map((b) => (paired ? Math.max(b.amount, b.income) : b.amount)));
  const grow = useDuration(450);
  const column = (value: number, color: string, selected: boolean) => (
    <Animated.View
      style={{
        height: value && Math.max(2, (value / top) * HEIGHT),
        flex: 1,
        maxWidth: 24,
        borderTopLeftRadius: 6,
        borderTopRightRadius: 6,
        backgroundColor: color,
        opacity: selected ? 1 : 0.4,
        transformOrigin: 'bottom',
        animationName: { from: { transform: [{ scaleY: 0 }] } },
        animationDuration: grow,
        animationTimingFunction: 'ease-out',
      }}
    />
  );
  const name = (b: SpendingBar) =>
    monthly ? `Tháng ${Number(b.from.slice(5, 7))}` : `Ngày ${formatDate(b.from).slice(0, 5)}`;
  const tick = (b: SpendingBar, i: number) => {
    if (monthly) return String(Number(b.from.slice(5, 7)));
    if (kind === 'week') return WEEKDAYS[new Date(`${b.from}T00:00:00`).getDay()];
    return i % 5 === 0 ? String(i + 1) : ''; // 31 cột thì chỉ đủ chỗ ghi cách 5 ngày
  };

  return (
    <View style={styles.chart}>
      <Text accessibilityLiveRegion="polite" style={{ fontSize: 15, color: c.text }}>
        {chosen === highest && chosen.amount > 0 && 'Chi nhiều nhất: '}
        {name(chosen)}, {paired && 'chi '}
        <Text style={{ fontWeight: '700', color: paired ? c.danger : c.text }}>{formatVnd(chosen.amount)}</Text>
        {paired && ', thu '}
        {paired && <Text style={{ fontWeight: '700', color: c.income }}>{formatVnd(chosen.income)}</Text>}
      </Text>
      <View style={styles.bars}>
        {bars.map((b, i) => (
          <Pressable
            key={b.from}
            accessibilityRole="button"
            accessibilityLabel={`${name(b)}: chi ${formatVnd(b.amount)}${paired ? `, thu ${formatVnd(b.income)}` : ''}`}
            accessibilityState={{ selected: b === chosen }}
            onPress={() => setPicked(b.from)}
            style={styles.column}
          >
            <View style={[styles.plot, { borderBottomColor: c.line }]}>
              {column(b.amount, paired ? c.danger : c.accent, b === chosen)}
              {paired && column(b.income, c.income, b === chosen)}
            </View>
            {/* Số ngày rộng hơn cột nên cho tràn sang hai bên. */}
            <Text style={[styles.tick, { color: c.muted }]}>
              {tick(b, i)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { paddingVertical: 12, gap: 12 },
  bars: { flexDirection: 'row' },
  column: { flex: 1, alignItems: 'center' },
  plot: {
    height: HEIGHT, width: '100%', paddingHorizontal: 1, flexDirection: 'row', alignItems: 'flex-end',
    justifyContent: 'center', gap: 1, borderBottomWidth: 1,
  },
  tick: { fontSize: 12, width: 24, textAlign: 'center', marginTop: 4 },
});
