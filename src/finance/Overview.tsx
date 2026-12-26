import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Press, Rolling } from '../motion';
import { periodOf } from '../summary/period';
import { summarize } from '../summary/summary';
import { Hero, Icon } from '../ui';
import { current } from './books';
import { useFinance } from './FinanceContext';
import { shownVnd, toDateString, totalBalance, type FinanceData } from './model';

/** Tổng tiền và thu chi tháng này. Chạm để sang Tổng kết. */
export function Overview({ data }: { data: FinanceData }) {
  const { update } = useFinance();
  const total = totalBalance(data);
  const month = summarize(data.transactions, periodOf('month', new Date(), 0, data));
  const figure = (label: string, value: number, icon: 'arrow-up' | 'arrow-down') => (
    <View style={[styles.flex, styles.panel]}>
      <View style={styles.figureLabel}>
        <View style={styles.arrow}><Icon name={icon} color="#fff" size={16} /></View>
        <Text style={styles.heroText}>{label}</Text>
      </View>
      <Text style={styles.figure} adjustsFontSizeToFit numberOfLines={1}>
        <Rolling value={value} format={(n) => shownVnd(data, n)} />
      </Text>
    </View>
  );
  return (
    <View>
      <Press
        accessibilityRole="button"
        accessibilityHint="Xem tổng kết tháng này"
        onPress={() =>
          router.navigate({ pathname: '/tong-ket', params: { kind: 'month', date: toDateString(new Date()) } })
        }
      >
        <Hero>
          <View style={styles.block}>
            <Text numberOfLines={1} style={[styles.heroText, styles.label]}>Tổng tiền hiện có{data.books?.length ? ` · ${current(data).name}` : ''}</Text>
            <Text
              style={styles.total}
              adjustsFontSizeToFit
              numberOfLines={1}
            >
              <Rolling value={total} format={(n) => shownVnd(data, n)} />
            </Text>
          </View>
          <View style={[styles.block, styles.month]}>
            {figure('Chi tháng này', month.expense, 'arrow-up')}
            {figure('Thu tháng này', month.income, 'arrow-down')}
          </View>
        </Hero>
      </Press>
      {/* Nằm ngoài thẻ, vì nút không được lồng trong nút. */}
      <Press
        accessibilityRole="button"
        accessibilityLabel={data.hideMoney ? 'Hiện số tiền' : 'Ẩn số tiền'}
        onPress={() => update((d) => ({ ...d, hideMoney: !d.hideMoney }))}
        style={styles.eye}
      >
        <Icon name={data.hideMoney ? 'eye-off' : 'eye'} color="#fff" size={24} />
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  label: { paddingRight: 36 }, // chừa chỗ hình con mắt
  eye: { position: 'absolute', top: 4, right: 8, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  total: { fontSize: 34, fontWeight: '800', letterSpacing: -0.5, color: '#fff' },
  block: { paddingVertical: 12, gap: 2 },
  month: { flexDirection: 'row', gap: 10, marginHorizontal: -6, paddingTop: 4 },
  panel: { borderRadius: 18, borderCurve: 'continuous', padding: 10, gap: 4, backgroundColor: 'rgba(255, 255, 255, 0.14)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.18)' },
  arrow: { width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(255, 255, 255, 0.2)', alignItems: 'center', justifyContent: 'center' },
  figureLabel: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroText: { fontSize: 14, color: '#fff' },
  figure: { fontSize: 18, fontWeight: '700', color: '#fff' },
});
