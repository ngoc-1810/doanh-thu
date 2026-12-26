import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { formatDate, formatVnd } from '../finance/model';
import { BOUNCE, useDuration } from '../motion';
import { useColors } from '../theme';
import { GLOSS } from '../ui';
import { isMonthly, type Period } from './period';
import type { SpendingBar } from './summary';

const HEIGHT = 120;
const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

/** Biểu đồ cột tổng chi, thêm cột tiền thu khi xem theo tháng. Chạm một cột để xem số tiền; lúc đầu hiện cột cao nhất.
 * `balance`: cột là số dư cuối ngày hoặc cuối tháng, lúc đầu hiện cột cuối. `income`: chỉ vẽ tiền thu. */
export function SpendingChart(props: { bars: SpendingBar[]; period: Period; balance?: boolean; income?: boolean }) {
  const { period, balance, income } = props;
  const bars = income ? props.bars.map((b) => ({ from: b.from, amount: b.income, income: 0 })) : props.bars;
  const c = useColors();
  const [picked, setPicked] = useState<string | null>(null);
  const highest = bars.reduce((a, b) => (b.amount > a.amount ? b : a));
  const chosen = bars.find((b) => b.from === picked) ?? (balance ? bars.at(-1)! : highest);
  const { kind } = period;
  const monthly = isMonthly(period);
  // Cột theo ngày không vẽ tiền thu, vì ngày nhận lương làm các cột chi thấp sát đáy.
  const paired = !balance && monthly && bars.some((b) => b.income > 0);
  const top = Math.max(...bars.map((b) => (paired ? Math.max(b.amount, b.income) : Math.abs(b.amount))));
  const grow = useDuration(450);
  const column = (value: number, color: string, selected: boolean, i: number) => (
    <Animated.View
      style={{
        height: value && Math.max(2, (Math.abs(value) / top) * HEIGHT),
        flex: 1,
        maxWidth: 24,
        borderTopLeftRadius: 8,
        borderTopRightRadius: 8,
        backgroundColor: color,
        backgroundImage: GLOSS,
        boxShadow: selected ? `0 4px 12px ${color}66` : undefined,
        opacity: selected ? 1 : 0.4,
        transformOrigin: 'bottom',
        animationName: { from: { transform: [{ scaleY: 0 }] } },
        animationDuration: grow,
        animationDelay: grow && (i * 420) / bars.length, // mọc lần lượt từ trái sang
        animationFillMode: 'backwards',
        animationTimingFunction: BOUNCE,
      }}
    />
  );
  const name = (b: SpendingBar) =>
    monthly ? `Tháng ${Number(b.from.slice(5, 7))}${kind === 'range' ? `/${b.from.slice(0, 4)}` : ''}` : `Ngày ${formatDate(b.from).slice(0, 5)}`;
  const tick = (b: SpendingBar, i: number) => {
    if (monthly) return String(Number(b.from.slice(5, 7)));
    if (kind === 'week') return WEEKDAYS[new Date(`${b.from}T00:00:00`).getDay()];
    return i % 5 === 0 ? String(Number(b.from.slice(8))) : ''; // 31 cột thì chỉ đủ chỗ ghi cách 5 ngày
  };

  return (
    <View style={styles.chart}>
      <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: c.text }}>
        {!balance && chosen === highest && chosen.amount > 0 && `${income ? 'Thu' : 'Chi'} nhiều nhất: `}
        {name(chosen)}{balance ? ', số dư ' : ', '}{paired && 'chi '}
        <Text style={{ fontWeight: '700', color: income ? c.income : paired || chosen.amount < 0 ? c.danger : c.text }}>{formatVnd(chosen.amount)}</Text>
        {paired && ', thu '}
        {paired && <Text style={{ fontWeight: '700', color: c.income }}>{formatVnd(chosen.income)}</Text>}
      </Text>
      <View style={styles.bars}>
        {bars.map((b, i) => (
          <Pressable
            key={b.from}
            accessibilityRole="button"
            accessibilityLabel={`${name(b)}: ${balance ? 'số dư' : income ? 'thu' : 'chi'} ${formatVnd(b.amount)}${paired ? `, thu ${formatVnd(b.income)}` : ''}`}
            accessibilityState={{ selected: b === chosen }}
            onPress={() => setPicked(b.from)}
            style={styles.column}
          >
            <View style={[styles.plot, { borderBottomColor: c.line }]}>
              {column(b.amount, income ? c.income : paired || b.amount < 0 ? c.danger : c.accent, b === chosen, i)}
              {paired && column(b.income, c.income, b === chosen, i)}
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
