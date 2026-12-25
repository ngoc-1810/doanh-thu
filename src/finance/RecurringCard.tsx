import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useColors } from '../theme';
import { Card, Divider, SectionTitle, TextButton } from '../ui';
import { useFinance } from './FinanceContext';
import { describeEntry, formatDate, formatVnd, stopRecurring, type Every, type FinanceData } from './model';

const EVERY_NAME: Record<Every, string> = { week: 'Mỗi tuần', month: 'Mỗi tháng', year: 'Mỗi năm' };

/** Các khoản app tự ghi theo kỳ. Thêm mới bằng ô Lặp lại trong màn hình Ghi khoản. */
export function RecurringCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const { update } = useFinance();
  const [stopping, setStopping] = useState<string | null>(null);
  const items = data.recurring ?? [];

  return (
    <View>
      <SectionTitle title="Khoản lặp lại" />
      <Card>
        {items.length === 0 && (
          <Text style={[styles.empty, { color: c.muted }]}>
            Chưa có. Khi ghi khoản, chọn Lặp lại để app tự ghi, ví dụ tiền nhà hoặc lương.
          </Text>
        )}
        {items.map((r, i) => {
          const { title, wallet } = describeEntry(data, { ...r, date: r.next });
          return (
            <View key={r.id}>
              {i > 0 && <Divider />}
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Text style={[styles.text, { color: c.text }]}>
                    {title}, {r.kind === 'income' ? '+' : '-'}
                    {formatVnd(r.amount)}
                  </Text>
                  <Text style={{ fontSize: 13, color: c.muted }}>
                    {[EVERY_NAME[r.every ?? 'month'], `lần tới ${formatDate(r.next)}`, wallet, r.note].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                {stopping !== r.id && <TextButton label="Dừng" onPress={() => setStopping(r.id)} />}
              </View>
              {stopping === r.id && (
                <View style={styles.row}>
                  <Text style={[styles.flex, { fontSize: 15, color: c.text }]}>
                    Dừng lặp lại? Các khoản đã ghi vẫn giữ.
                  </Text>
                  <TextButton danger label="Dừng hẳn" onPress={() => update((d) => stopRecurring(d, r.id))} />
                  <TextButton label="Giữ lại" onPress={() => setStopping(null)} />
                </View>
              )}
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 6 },
  text: { fontSize: 16, fontWeight: '600' },
});
