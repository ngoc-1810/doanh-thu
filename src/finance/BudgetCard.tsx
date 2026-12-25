import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { useColors } from '../theme';
import { Badge, Card, Divider, SectionTitle, TextButton } from '../ui';
import { monthBudget } from './budget';
import { lookOf } from './category-look';
import { formatVnd, type FinanceData } from './model';

/** Ngân sách tháng này: tổng còn được chi và từng khoản nhỏ. */
export function BudgetCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const { lines, budget, spent, daysLeft } = monthBudget(data, new Date());
  const left = (budget: number, spent: number) =>
    spent > budget ? `Vượt ${formatVnd(spent - budget)}` : `Còn ${formatVnd(budget - spent)}`;
  const bar = (budget: number, spent: number, color: string) => (
    <View style={[styles.track, { backgroundColor: c.field }]}>
      <View
        style={{
          height: 8,
          width: `${Math.min(100, (spent / budget) * 100)}%`,
          backgroundColor: spent > budget ? c.danger : color,
        }}
      />
    </View>
  );
  const color = (budget: number, spent: number) => (spent > budget ? c.danger : c.text);

  return (
    <>
      <SectionTitle
        title="Ngân sách tháng này"
        right={
          <TextButton
            label={lines.length ? 'Sửa' : 'Đặt ngân sách'}
            onPress={() => router.navigate('/tai-khoan')}
          />
        }
      />
      <Card>
        {lines.length === 0 ? (
          <Text style={[styles.empty, { color: c.muted }]}>
            Chưa đặt ngân sách. Trong tab Tài khoản, chạm vào một khoản nhỏ để đặt số tiền mỗi tháng.
          </Text>
        ) : (
          <View style={styles.block}>
            <Text style={[styles.total, { color: color(budget, spent) }]}>{left(budget, spent)}</Text>
            {bar(budget, spent, c.accent)}
            <Text style={[styles.small, { color: c.muted }]}>
              Đã chi {formatVnd(spent)} trong {formatVnd(budget)}.{' '}
              {daysLeft ? `Còn ${daysLeft} ngày đến cuối tháng.` : 'Hôm nay là ngày cuối tháng.'}
            </Text>
          </View>
        )}
        {lines.map(({ category, budget, spent }) => {
          const look = lookOf(category);
          return (
            <View key={category.id}>
              <Divider />
              <View style={styles.row}>
                <Badge {...look} />
                <View style={[styles.flex, { gap: 6 }]}>
                  <View style={styles.line}>
                    <Text style={[styles.flex, styles.text, { color: c.text }]}>{category.name}</Text>
                    <Text style={[styles.text, { color: color(budget, spent) }]}>{left(budget, spent)}</Text>
                  </View>
                  {bar(budget, spent, look.color)}
                  <Text style={[styles.small, { color: c.muted }]}>
                    Đã chi {formatVnd(spent)} trong {formatVnd(budget)}
                  </Text>
                </View>
              </View>
            </View>
          );
        })}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  empty: { fontSize: 15, paddingVertical: 16, textAlign: 'center' },
  block: { paddingVertical: 12, gap: 8 },
  total: { fontSize: 22, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { fontSize: 16, fontWeight: '600' },
  small: { fontSize: 14 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
});
