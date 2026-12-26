import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useColors } from '../theme';
import { Card, Divider, ErrorText, TextButton } from '../ui';
import { useFinance } from './FinanceContext';
import { describeEntry, formatDate, formatVnd, restoreEntries, type FinanceData } from './model';

/** Các khoản xoá gần đây, lấy lại được từng khoản. */
export function TrashCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const { update } = useFinance();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const items = data.trash ?? [];
  return (
    <View style={{ gap: 12 }}>
      <ErrorText>{error}</ErrorText>
      <Card>
        {items.length === 0 && <Text style={[styles.empty, { color: c.muted }]}>Chưa xoá khoản nào.</Text>}
        {items.map((t, i) => {
          const { title, wallet } = describeEntry(data, t);
          return (
            <View key={t.id}>
              {i > 0 && <Divider />}
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Text style={[styles.text, { color: c.text }]}>{title} · {formatVnd(t.amount)}</Text>
                  <Text style={{ fontSize: 14, color: c.muted }}>{[formatDate(t.date), wallet, t.note].filter(Boolean).join(' · ')}</Text>
                </View>
                <TextButton
                  label="Lấy lại"
                  onPress={() => {
                    try {
                      update((d) => restoreEntries(d, [t]));
                      setError(null);
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                />
              </View>
            </View>
          );
        })}
      </Card>
      {items.length > 0 && (
        <View style={styles.actions}>
          {confirming && <TextButton label="Giữ lại" onPress={() => setConfirming(false)} />}
          <TextButton
            danger
            label={confirming ? `Xoá hẳn ${items.length} khoản` : 'Dọn sạch'}
            onPress={() => {
              if (confirming) update((d) => ({ ...d, trash: [] }));
              setConfirming(!confirming);
            }}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 6 },
  text: { fontSize: 16, fontWeight: '600' },
  empty: { fontSize: 14, paddingVertical: 16, textAlign: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'center', columnGap: 24 },
});
