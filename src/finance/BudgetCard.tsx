import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useColors } from '../theme';
import { fromDateString, periodOf } from '../summary/period';
import { Badge, Card, Divider, IconButton, Progress, SectionTitle, TextButton } from '../ui';
import { monthBudget, weekBudget, weekLines } from './budget';
import { lookOf } from './category-look';
import { formatVnd, type FinanceData } from './model';

/** Ngân sách tháng này: tổng còn được chi, và các khoản sắp hết; mở ra mới hiện đủ. Lùi được về các tháng trước. Chưa đặt thì không hiện gì. */
export function BudgetCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const [all, setAll] = useState(false);
  const [offset, setOffset] = useState(0);
  const now = new Date();
  const period = periodOf('month', now, offset, data);
  const { lines, budget, spent, daysLeft, perDay, forecast } = monthBudget(data, offset ? fromDateString(period.to) : now);
  const week = offset && budget ? null : weekBudget(data, now);
  const rows = [
    ...lines.map((l) => ({ ...l, name: l.category.name })),
    ...(offset && budget ? [] : weekLines(data, now)).map((l) => ({ ...l, name: `${l.category.name}, tuần này` })),
  ];
  const headed = budget > 0 || !!week;
  if (!headed && !rows.length) return null;
  const shown = all || !headed ? rows : rows.filter((l) => l.spent >= l.budget * 0.8);
  const left = (budget: number, spent: number) =>
    spent > budget ? `Vượt ${formatVnd(spent - budget)}` : `Còn ${formatVnd(budget - spent)}`;
  const bar = (budget: number, spent: number, color: string) => (
    <Progress ratio={spent / budget} color={spent > budget ? c.danger : color} />
  );
  const color = (budget: number, spent: number) => (spent > budget ? c.danger : c.text);

  return (
    <>
      <SectionTitle
        title={!budget ? 'Ngân sách' : offset ? `Ngân sách ${Number(period.from.slice(5, 7))}/${period.from.slice(0, 4)}` : 'Ngân sách tháng này'}
        right={
          <View style={{ flexDirection: 'row' }}>
            {budget > 0 && (
              <>
                <IconButton icon="chevron-left" label="Ngân sách tháng trước" onPress={() => setOffset(offset - 1)} />
                <IconButton icon="chevron-right" label="Ngân sách tháng sau" disabled={offset === 0} onPress={() => setOffset(offset + 1)} />
              </>
            )}
            <TextButton label="Sửa" onPress={() => router.navigate('/tai-khoan?mo=expense')} />
          </View>
        }
      />
      <Card>
        {budget > 0 && <View style={styles.block}>
            <Text style={[styles.total, { color: color(budget, spent) }]}>{left(budget, spent)}</Text>
            {bar(budget, spent, c.accent)}
            <Text style={[styles.small, { color: c.muted }]}>
              Đã chi {formatVnd(spent)} trong {formatVnd(budget)}.
              {offset === 0 &&
                `\n${daysLeft ? `Còn ${daysLeft} ngày` : 'Hôm nay là ngày cuối tháng'}${perDay > 0 ? `, nên chi tối đa ${formatVnd(perDay)} mỗi ngày` : ''}.`}
            </Text>
            {offset === 0 && forecast !== null && spent > 0 && spent <= budget && (
              <Text style={[styles.small, { color: forecast > budget ? c.danger : c.muted }]}>
                Cứ chi như từ đầu tháng thì cả tháng hết khoảng {formatVnd(forecast)}{forecast > budget && `, vượt ${formatVnd(forecast - budget)}`}.
              </Text>
            )}
        </View>}
        {week && (
          <>
            {budget > 0 && <Divider />}
            <View style={styles.block}>
              <View style={styles.line}>
                <Text style={[styles.name, styles.text, { color: c.text }]}>Cả tuần này</Text>
                <Text style={[styles.text, { color: color(week.budget, week.spent) }]}>{left(week.budget, week.spent)}</Text>
              </View>
              {bar(week.budget, week.spent, c.accent)}
              <Text style={[styles.small, { color: c.muted }]}>
                Đã chi {formatVnd(week.spent)} trong {formatVnd(week.budget)}. {week.daysLeft ? `Còn ${week.daysLeft} ngày` : 'Hôm nay là ngày cuối tuần'}.
              </Text>
            </View>
          </>
        )}
        {shown.map(({ category, name, budget, spent }, i) => {
          const look = lookOf(category);
          return (
            <View key={name}>
              {(headed || i > 0) && <Divider />}
              <View style={styles.row}>
                <Badge {...look} />
                <View style={[styles.flex, { gap: 6 }]}>
                  <View style={styles.line}>
                    <Text style={[styles.name, styles.text, { color: c.text }]}>{name}</Text>
                    <Text style={[styles.text, { color: color(budget, spent) }]}>{left(budget, spent)}</Text>
                  </View>
                  {bar(budget, spent, look.color)}
                </View>
              </View>
            </View>
          );
        })}
        {headed && (all || shown.length < rows.length) && (
          <>
            <Divider />
            <TextButton label={all ? 'Thu gọn' : `Xem cả ${rows.length} khoản`} onPress={() => setAll(!all)} />
          </>
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  block: { paddingVertical: 12, gap: 8 },
  total: { fontSize: 26, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  line: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 }, // không đủ chỗ thì số tiền xuống dòng
  name: { flexGrow: 1, flexShrink: 1 },
  text: { fontSize: 16, fontWeight: '600' },
  small: { fontSize: 14 },
});
