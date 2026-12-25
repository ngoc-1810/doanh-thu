import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Press } from '../motion';
import { useColors } from '../theme';
import { Card, Divider, SectionTitle, TextButton } from '../ui';
import { EntrySheet } from './EntrySheet';
import { debtsByPerson, formatDate, formatVnd, toDateString, type FinanceData, type PersonDebt } from './model';

/** Ai đang nợ mình và mình đang nợ ai. */
export function DebtsCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const [adding, setAdding] = useState(false);
  const [settling, setSettling] = useState<PersonDebt | null>(null);
  const people = debtsByPerson(data);
  const today = toDateString(new Date());

  return (
    <View>
      <SectionTitle
        title="Chạm vào tên để ghi trả nợ"
        right={<TextButton label="Ghi vay nợ" onPress={() => setAdding(true)} />}
      />
      <Card>
        {people.length === 0 && (
          <Text style={[styles.empty, { color: c.muted }]}>Không ai nợ ai.</Text>
        )}
        {people.map(({ person, owed, due }, i) => (
          <View key={person}>
            {i > 0 && <Divider />}
            <Press
              accessibilityRole="button"
              accessibilityHint={owed > 0 ? 'Ghi thu nợ' : 'Ghi trả nợ'}
              onPress={() => setSettling({ person, owed })}
              style={styles.row}
            >
              <View style={styles.flex}>
                <Text style={[styles.text, { color: c.text }]}>{person}</Text>
                <Text style={{ fontSize: 14, color: due && due < today ? c.danger : c.muted }}>
                  {owed > 0 ? 'Đang nợ bạn' : 'Bạn đang nợ'}
                  {due && `, ${due < today ? 'quá hẹn' : 'hẹn trả'} ${formatDate(due)}`}
                </Text>
              </View>
              <Text style={[styles.text, { color: owed > 0 ? c.income : c.danger }]}>
                {formatVnd(Math.abs(owed))}
              </Text>
            </Press>
          </View>
        ))}
      </Card>
      {settling && <EntrySheet data={data} settle={settling} onClose={() => setSettling(null)} />}
      {adding && <EntrySheet data={data} initialKind="debt" onClose={() => setAdding(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  empty: { fontSize: 14, paddingVertical: 16, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 6 },
  text: { fontSize: 16, fontWeight: '600' },
});
