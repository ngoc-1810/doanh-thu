import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useColors } from '../theme';
import { Badge, Card, Divider, ErrorText, Icon, SectionTitle, Sheet, TextButton } from '../ui';
import { EntryRow } from './EntryRow';
import { useFinance } from './FinanceContext';
import { entriesOf, formatVnd, removeEvent, saveEvent, type Event, type FinanceData } from './model';

const entriesIn = (data: FinanceData, id: string) => entriesOf(data).filter((t) => 'kind' in t && t.eventId === id);

const totals = (data: FinanceData, id: string) => {
  const sum = (kind: 'income' | 'expense') =>
    data.transactions.filter((t) => t.eventId === id && t.kind === kind).reduce((total, t) => total + t.amount, 0);
  return { expense: sum('expense'), income: sum('income') };
};

/** Tổng chi của từng chuyến đi, sự kiện. Thêm mới trong màn hình Ghi khoản. */
export function EventsCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const [openId, setOpenId] = useState<string | null>(null);
  const events = data.events ?? [];
  const opened = events.find((e) => e.id === openId);

  return (
    <View>
      <SectionTitle title="Chuyến đi, sự kiện" />
      <Card>
        {events.length === 0 && (
          <Text style={[styles.empty, { color: c.muted }]}>
            Chưa có. Khi ghi khoản, chạm Chuyến đi, sự kiện để thêm, rồi xem tổng chi của cả chuyến ở đây.
          </Text>
        )}
        {events.map((e, i) => (
          <View key={e.id}>
            {i > 0 && <Divider />}
            <Pressable accessibilityRole="button" onPress={() => setOpenId(e.id)} style={styles.row}>
              <Badge icon="bag-suitcase" color="#B0306A" size={36} />
              <View style={styles.flex}>
                <Text style={[styles.text, { color: c.text }]}>{e.name}</Text>
                {e.ended && <Text style={{ fontSize: 13, color: c.muted }}>Đã kết thúc</Text>}
              </View>
              <Text style={[styles.text, { color: c.text }]}>{formatVnd(totals(data, e.id).expense)}</Text>
              <Icon name="chevron-right" color={c.muted} />
            </Pressable>
          </View>
        ))}
      </Card>
      {opened && <EventSheet event={opened} data={data} onClose={() => setOpenId(null)} />}
    </View>
  );
}

function EventSheet({ event, data, onClose }: { event: Event; data: FinanceData; onClose: () => void }) {
  const c = useColors();
  const { update } = useFinance();
  const [name, setName] = useState(event.name);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const entries = entriesIn(data, event.id);
  const { expense, income } = totals(data, event.id);

  const save = (change: Partial<Event>) => {
    try {
      update((d) => saveEvent(d, { ...event, name, ...change }));
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Sheet title="Chuyến đi, sự kiện" closeLabel="Huỷ" onClose={onClose} onSave={() => save({})}>
      <ErrorText>{error}</ErrorText>
      <Card>
        <TextInput
          style={[styles.name, { color: c.text }]}
          accessibilityLabel="Tên chuyến đi hoặc sự kiện"
          value={name}
          onChangeText={setName}
          maxLength={30}
        />
        <Divider />
        <Text style={[styles.total, { color: c.text }]}>
          Đã chi {formatVnd(expense)}
          {income > 0 && `, đã thu ${formatVnd(income)}`}
        </Text>
      </Card>
      <Card>
        {entries.length === 0 && <Text style={[styles.empty, { color: c.muted }]}>Chưa có khoản nào.</Text>}
        {entries.map((t, i) => (
          <View key={t.id}>
            {i > 0 && <Divider />}
            <EntryRow entry={t} data={data} />
          </View>
        ))}
      </Card>
      <View style={styles.actions}>
        {confirming ? (
          <>
            <Text style={{ fontSize: 15, color: c.text }}>Xoá? Các khoản đã ghi vẫn giữ nguyên.</Text>
            <TextButton
              danger
              label="Xoá hẳn"
              onPress={() => {
                update((d) => removeEvent(d, event.id));
                onClose();
              }}
            />
            <TextButton label="Giữ lại" onPress={() => setConfirming(false)} />
          </>
        ) : (
          <>
            <TextButton label={event.ended ? 'Mở lại' : 'Kết thúc'} onPress={() => save({ ended: !event.ended })} />
            <TextButton danger label="Xoá" onPress={() => setConfirming(true)} />
          </>
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  empty: { fontSize: 15, paddingVertical: 16, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 6 },
  text: { fontSize: 16, fontWeight: '600' },
  name: { fontSize: 17, fontWeight: '600', minHeight: 50 },
  total: { fontSize: 16, paddingVertical: 14 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 16 },
});
