import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { DateField } from '../schedule/date-field';
import { Press } from '../motion';
import { useColors } from '../theme';
import { Badge, Card, Divider, ErrorText, Sheet, TextButton } from '../ui';
import { lookOf } from './category-look';
import { useFinance } from './FinanceContext';
import {
  describeEntry, editRecurring, formatDate, formatVnd, stopRecurring, toDateString, type Every, type FinanceData, type Recurring,
} from './model';
import { MoneyInput } from './MoneyInput';

const EVERY_NAME: Record<Every, string> = { week: 'Mỗi tuần', month: 'Mỗi tháng', year: 'Mỗi năm' };

/** Các khoản app tự ghi theo kỳ, chạm để sửa hoặc dừng. Thêm mới bằng ô Lặp lại trong màn hình Ghi khoản. */
export function RecurringCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const [editing, setEditing] = useState<Recurring | null>(null);
  const items = [...(data.recurring ?? [])].sort((a, b) => (a.next < b.next ? -1 : a.next > b.next ? 1 : 0));

  return (
    <View>
      <Card>
        {items.length === 0 && (
          <Text style={[styles.empty, { color: c.muted }]}>
            Chưa có. Khi ghi khoản, chọn Lặp lại để app tự ghi, ví dụ tiền nhà hoặc lương.
          </Text>
        )}
        {items.map((r, i) => {
          const { title, wallet } = describeEntry(data, { ...r, date: r.next });
          const income = r.kind === 'income';
          const category = data.categories.find((x) => x.id === r.categoryId);
          return (
            <View key={r.id}>
              {i > 0 && <Divider />}
              <Press
                accessibilityRole="button"
                accessibilityHint="Sửa hoặc dừng lặp lại"
                onPress={() => setEditing(r)}
                style={styles.row}
              >
                <Badge {...(income && !category ? { icon: 'cash-plus', color: '#1E7A3C' } : lookOf(category))} />
                <View style={styles.flex}>
                  <Text style={[styles.text, { color: c.text }]}>{title}</Text>
                  <Text style={{ fontSize: 13, color: c.muted }}>
                    {[`${EVERY_NAME[r.every ?? 'month']}, lần tới ${formatDate(r.next)}`, wallet, r.note].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <Text style={[styles.text, { color: income ? c.income : c.danger }]}>
                  {income ? '+' : '-'}
                  {formatVnd(r.amount)}
                </Text>
              </Press>
            </View>
          );
        })}
      </Card>
      {editing && (
        <RecurringSheet
          item={editing}
          title={describeEntry(data, { ...editing, date: editing.next }).title}
          onClose={() => setEditing(null)}
        />
      )}
    </View>
  );
}

function RecurringSheet({ item, title, onClose }: { item: Recurring; title: string; onClose: () => void }) {
  const c = useColors();
  const { update } = useFinance();
  const [amount, setAmount] = useState(item.amount);
  const [note, setNote] = useState(item.note);
  const [next, setNext] = useState(item.next);
  const [stopping, setStopping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    try {
      update((d) => editRecurring(d, item.id, { amount, note, next }, toDateString(new Date())));
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Sheet title={title} closeLabel="Huỷ" onClose={onClose} onSave={save}>
      <ErrorText>{error}</ErrorText>
      <Card>
        <Text style={[styles.hint, { color: c.muted }]}>Số tiền {EVERY_NAME[item.every ?? 'month'].toLowerCase()}</Text>
        <View style={styles.row}>
          <MoneyInput
            label="Số tiền mỗi lần"
            style={[styles.amount, styles.flex, { color: c.text }]}
            value={amount}
            onChange={setAmount}
          />
          <Text style={[styles.amount, { color: c.text }]}>đ</Text>
        </View>
      </Card>
      <Card>
        <View style={styles.row}>
          <Badge icon="calendar-month" color="#1B6CB0" size={36} />
          <Text style={[styles.flex, { fontSize: 16, color: c.text }]}>Lần tới</Text>
          <DateField mode="date" day={next} time="00:00" onDay={setNext} onTime={() => {}} />
        </View>
        <Divider />
        <View style={styles.row}>
          <Badge icon="pencil" color="#4F6470" size={36} />
          <TextInput
            style={[styles.flex, styles.note, { color: c.text }]}
            accessibilityLabel="Ghi chú"
            placeholder="Ghi chú (không bắt buộc)"
            placeholderTextColor={c.muted}
            value={note}
            onChangeText={setNote}
            maxLength={100}
          />
        </View>
      </Card>
      <Text style={{ fontSize: 15, color: c.muted }}>Chỉ áp dụng từ lần tới. Các khoản đã ghi giữ nguyên.</Text>
      <View style={styles.stop}>
        {stopping ? (
          <>
            <Text style={{ fontSize: 16, color: c.text }}>Dừng lặp lại?</Text>
            <TextButton
              danger
              label="Dừng hẳn"
              onPress={() => {
                update((d) => stopRecurring(d, item.id));
                onClose();
              }}
            />
            <TextButton label="Giữ lại" onPress={() => setStopping(false)} />
          </>
        ) : (
          <TextButton danger label="Dừng lặp lại" onPress={() => setStopping(true)} />
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  empty: { fontSize: 15, paddingVertical: 16, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 6 },
  text: { fontSize: 16, fontWeight: '600' },
  hint: { fontSize: 14, marginTop: 8 },
  amount: { fontSize: 32, fontWeight: '700', minHeight: 52 },
  note: { fontSize: 16, minHeight: 44 },
  stop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 16 },
});
