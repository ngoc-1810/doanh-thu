import { useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';

import { Press } from '../motion';
import { useColors } from '../theme';
import { Button, Card, Divider, ErrorText, SectionTitle, Sheet, TextButton } from '../ui';
import { EntryRow } from './EntryRow';
import { EntrySheet } from './EntrySheet';
import { debtsByPerson, debtText, entriesOf, formatDate, formatVnd, toDateString, type FinanceData, type PersonDebt } from './model';

/** Ai đang nợ mình và mình đang nợ ai. */
export function DebtsCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const people = debtsByPerson(data);
  const opened = people.find((p) => p.person.toLowerCase() === name?.toLowerCase()); // trả hết thì tự đóng
  const today = toDateString(new Date());

  return (
    <View>
      <SectionTitle
        title="Đang vay, đang cho vay"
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
              accessibilityHint="Xem các lần vay, trả"
              onPress={() => setName(person)}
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
      {opened && <PersonSheet debt={opened} data={data} onClose={() => setName(null)} />}
      {adding && <EntrySheet data={data} initialKind="debt" onClose={() => setAdding(false)} />}
    </View>
  );
}

/** Một người còn nợ bao nhiêu, các lần vay và trả, ghi trả hoặc gửi lời nhắc. */
function PersonSheet({ debt, data, onClose }: { debt: PersonDebt; data: FinanceData; onClose: () => void }) {
  const c = useColors();
  const [settling, setSettling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { person, owed, due } = debt;
  const entries = entriesOf(data).filter((t) => 'person' in t && t.person.toLowerCase() === person.toLowerCase());
  return (
    <Sheet title={person} closeLabel="Đóng" onClose={onClose}>
      <ErrorText>{error}</ErrorText>
      <Card>
        <View style={styles.total}>
          <Text style={{ fontSize: 14, color: c.muted }}>{owed > 0 ? 'Đang nợ bạn' : 'Bạn đang nợ'}</Text>
          <Text style={[styles.big, { color: owed > 0 ? c.income : c.danger }]}>{formatVnd(Math.abs(owed))}</Text>
          {due && <Text style={{ fontSize: 14, color: c.muted }}>Hẹn trả {formatDate(due)}</Text>}
        </View>
      </Card>
      <Button label={owed > 0 ? 'Ghi thu nợ' : 'Ghi trả nợ'} onPress={() => setSettling(true)} />
      {owed > 0 && (
        <View style={{ alignItems: 'center' }}>
          <TextButton
            label="Gửi lời nhắc"
            onPress={() => Share.share({ message: debtText(debt) }).catch(() => setError('Máy này chưa gửi được.'))}
          />
        </View>
      )}
      <SectionTitle title="Các lần vay, trả" />
      <Card>
        {entries.map((t, i) => (
          <View key={t.id}>
            {i > 0 && <Divider />}
            <EntryRow entry={t} data={data} />
          </View>
        ))}
      </Card>
      {settling && <EntrySheet data={data} settle={debt} onClose={() => setSettling(false)} />}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  empty: { fontSize: 14, paddingVertical: 16, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 6 },
  text: { fontSize: 16, fontWeight: '600' },
  total: { paddingVertical: 14, gap: 4 },
  big: { fontSize: 26, fontWeight: '700' },
});
