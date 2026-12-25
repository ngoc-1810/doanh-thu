import { StyleSheet, Text, View } from 'react-native';

import { useColors } from '../theme';
import { Card, Divider, Progress, SectionTitle } from '../ui';
import { formatDate, formatVnd, savingPerMonth, toDateString, walletBalances, walletsOf, type FinanceData } from './model';

/** Mỗi mục tiêu là một ví có đặt số tiền muốn để dành; chuyển tiền vào ví đó là tiết kiệm. */
export function GoalsCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const balances = walletBalances(data);
  const goals = walletsOf(data).filter((b) => b.goal);
  const today = toDateString(new Date());

  return (
    <View>
      <SectionTitle title="Mục tiêu tiết kiệm" />
      <Card>
        {goals.length === 0 && (
          <Text style={[styles.empty, { color: c.muted }]}>
            Chưa có. Bấm Sửa, thêm ví để tạo một quỹ, ví dụ Quỹ mua xe, đặt mục tiêu rồi chuyển tiền vào quỹ.
          </Text>
        )}
        {goals.map((wallet, i) => {
          const { id, name, goal = 0, goalDate } = wallet;
          const saved = balances[id];
          const perMonth = savingPerMonth(wallet, saved, today);
          return (
            <View key={id}>
              {i > 0 && <Divider />}
              <View style={styles.goal}>
                <View style={styles.line}>
                  <Text style={[styles.text, styles.flex, { color: c.text }]}>{name}</Text>
                  <Text style={[styles.text, { color: saved >= goal ? c.income : c.text }]}>
                    {saved >= goal ? 'Đã đạt' : `Còn thiếu ${formatVnd(goal - saved)}`}
                  </Text>
                </View>
                <Progress ratio={saved / goal} color={saved >= goal ? c.income : c.accent} />
                <Text style={{ fontSize: 14, color: c.muted }}>
                  Đã có {formatVnd(saved)} trong {formatVnd(goal)}
                </Text>
                {goalDate && saved < goal && (
                  <Text style={{ fontSize: 14, color: perMonth ? c.muted : c.danger }}>
                    {perMonth
                      ? `Để dành ${formatVnd(perMonth)} mỗi tháng để kịp ${formatDate(goalDate)}`
                      : `Đã tới hạn ${formatDate(goalDate)}`}
                  </Text>
                )}
              </View>
            </View>
          );
        })}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  empty: { fontSize: 15, paddingVertical: 16, textAlign: 'center' },
  goal: { gap: 6, paddingVertical: 12 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { fontSize: 16, fontWeight: '600' },
});
