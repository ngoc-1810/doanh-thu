import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { periodOf } from '../summary/period';
import { summarize } from '../summary/summary';
import { Hero, Icon } from '../ui';
import { formatVnd, toDateString, totalBalance, type FinanceData } from './model';

/** Tổng tiền và thu chi tháng này. Chạm để sang Tổng kết. */
export function Overview({ data }: { data: FinanceData }) {
  const total = totalBalance(data);
  const month = summarize(data.transactions, periodOf('month', new Date()));
  const figure = (label: string, value: number, icon: 'arrow-up' | 'arrow-down') => (
    <View style={styles.flex}>
      <View style={styles.figureLabel}>
        <Icon name={icon} color="#fff" size={16} />
        <Text style={styles.heroText}>{label}</Text>
      </View>
      <Text style={styles.figure} adjustsFontSizeToFit numberOfLines={1}>
        {formatVnd(value)}
      </Text>
    </View>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Xem tổng kết tháng này"
      onPress={() =>
        router.navigate({ pathname: '/tong-ket', params: { kind: 'month', date: toDateString(new Date()) } })
      }
      style={({ pressed }) => pressed && { transform: [{ scale: 0.98 }] }}
    >
      <Hero>
        <View style={styles.block}>
          <Text style={styles.heroText}>Tổng tiền hiện có</Text>
          <Text
            style={styles.total}
            adjustsFontSizeToFit
            numberOfLines={1}
          >
            {formatVnd(total)}
          </Text>
        </View>
        <View style={styles.heroLine} />
        <View style={[styles.block, styles.month]}>
          {figure('Chi tháng này', month.expense, 'arrow-up')}
          {figure('Thu tháng này', month.income, 'arrow-down')}
        </View>
      </Hero>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  total: { fontSize: 36, fontWeight: '800', letterSpacing: -0.5, color: '#fff' },
  block: { paddingVertical: 12, gap: 2 },
  month: { flexDirection: 'row', gap: 16 },
  figureLabel: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  heroText: { fontSize: 14, color: '#fff' },
  heroLine: { height: 1, backgroundColor: 'rgba(255, 255, 255, 0.2)' },
  figure: { fontSize: 19, fontWeight: '700', color: '#fff' },
});
