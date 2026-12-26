import { useState } from 'react';
import { StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { DateField } from '../schedule/date-field';
import { Press } from '../motion';
import { useColors } from '../theme';
import { Badge, Card, Divider, ErrorText, OptionRow, Row, Segmented, Sheet, TextButton, type IconName } from '../ui';
import { lookOf } from './category-look';
import { EntrySheet, walletIcon } from './EntrySheet';
import { useFinance } from './FinanceContext';
import {
  describeEntry, editRecurring, formatDate, formatVnd, nextBill, stopRecurring, toDateString, walletsOf, type Every, type FinanceData, type Recurring,
} from './model';
import { MoneyInput } from './MoneyInput';

const EVERY_NAME: Record<Every, string> = { week: 'Mỗi tuần', month: 'Mỗi tháng', year: 'Mỗi năm' };

const EVERY = [
  { value: 'week', label: 'Tuần' },
  { value: 'month', label: 'Tháng' },
  { value: 'year', label: 'Năm' },
] as const;

/** Các khoản app tự ghi theo kỳ và hoá đơn chờ nhập số tiền, chạm để sửa hoặc dừng. Thêm mới bằng ô Lặp lại trong màn hình Ghi khoản. */
export function RecurringCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const { update } = useFinance();
  const [editing, setEditing] = useState<Recurring | null>(null);
  const [paying, setPaying] = useState<Recurring | null>(null);
  const today = toDateString(new Date());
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
                  <Text style={{ fontSize: 14, color: c.muted }}>
                    {[`${EVERY_NAME[r.every ?? 'month']}, ${!r.bill ? 'lần tới' : r.next < today ? 'quá hạn' : 'hạn'} ${formatDate(r.next)}`, wallet, r.note].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <Text style={[styles.text, { color: income ? c.income : c.danger }]}>
                  {r.bill ? '~' : income ? '+' : '-'}
                  {formatVnd(r.amount)}
                </Text>
              </Press>
              {r.bill && (
                <View style={styles.bill}>
                  <TextButton label="Bỏ qua kỳ này" onPress={() => update((d) => nextBill(d, r.id))} />
                  <TextButton label={income ? 'Đã nhận' : 'Đã trả'} onPress={() => setPaying(r)} />
                </View>
              )}
            </View>
          );
        })}
      </Card>
      {paying && (
        <EntrySheet
          data={data}
          initialKind={paying.kind}
          prefill={{
            amount: paying.amount, note: paying.note, categoryId: paying.categoryId, wallet: paying.wallet, unreported: paying.unreported,
          }}
          onSaved={() => update((d) => nextBill(d, paying.id))}
          onClose={() => setPaying(null)}
        />
      )}
      {editing && (
        <RecurringSheet
          item={editing}
          data={data}
          title={describeEntry(data, { ...editing, date: editing.next }).title}
          onClose={() => setEditing(null)}
        />
      )}
    </View>
  );
}

function RecurringSheet({ item, data, title, onClose }: { item: Recurring; data: FinanceData; title: string; onClose: () => void }) {
  const c = useColors();
  const { update } = useFinance();
  const [amount, setAmount] = useState(item.amount);
  const [note, setNote] = useState(item.note);
  const [next, setNext] = useState(item.next);
  const [wallet, setWallet] = useState(item.wallet);
  const [categoryId, setCategoryId] = useState(item.categoryId);
  const [every, setEvery] = useState<Every>(item.every ?? 'month');
  const [bill, setBill] = useState(!!item.bill);
  const [open, setOpen] = useState<string | null>(null);
  const [stopping, setStopping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    try {
      update((d) => editRecurring(d, item.id, { amount, note, next, wallet, categoryId, every, bill: bill || undefined }, toDateString(new Date())));
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const picker = (
    label: string, value: string | null, options: { id: string; name: string; icon: IconName; color: string }[], pick: (id: string) => void,
  ) => {
    const chosen = options.find((o) => o.id === value);
    return (
      <>
        <Row
          label={label}
          icon={chosen?.icon ?? 'shape'}
          color={chosen?.color ?? '#4F6470'}
          value={chosen?.name ?? 'Chưa chọn'}
          expanded={open === label}
          onPress={() => setOpen(open === label ? null : label)}
        />
        {open === label && (
          <View accessibilityRole="radiogroup" style={{ paddingLeft: 20 }}>
            {options.map((o) => (
              <OptionRow
                key={o.id}
                label={o.name}
                icon={o.icon}
                color={o.color}
                selected={o.id === value}
                onPress={() => {
                  pick(o.id);
                  setOpen(null);
                }}
              />
            ))}
          </View>
        )}
      </>
    );
  };
  const income = item.kind === 'income';

  return (
    <Sheet title={title} closeLabel="Huỷ" onClose={onClose} onSave={save}>
      <ErrorText>{error}</ErrorText>
      <Card>
        <Text style={[styles.hint, { color: c.muted }]}>Số tiền {EVERY_NAME[every].toLowerCase()}</Text>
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
      <Segmented options={EVERY} value={every} onChange={setEvery} />
      <Card>
        {picker(
          income ? 'Mục thu' : 'Khoản nhỏ',
          categoryId,
          data.categories
            .filter((x) => !!x.income === income && (!x.deleted || x.id === item.categoryId))
            .map((x) => ({ id: x.id, name: x.name, ...lookOf(x) })),
          setCategoryId,
        )}
        <Divider />
        {picker(
          'Ví',
          wallet,
          walletsOf(data).map((w) => ({ id: w.id, name: w.name, icon: walletIcon(w.id), color: '#A65A00' })),
          setWallet,
        )}
        <Divider />
        <View style={styles.row}>
          <Badge icon="calendar-month" color="#1B6CB0" size={36} />
          <Text style={[styles.flex, { fontSize: 16, color: c.text }]}>Lần tới</Text>
          <DateField mode="date" day={next} time="00:00" onDay={setNext} onTime={() => {}} />
        </View>
        <Divider />
        <View style={styles.row}>
          <Badge icon="receipt" color="#A65A00" size={36} />
          <Text style={[styles.flex, { fontSize: 16, color: c.text }]}>Số tiền mỗi lần mỗi khác</Text>
          <Switch accessibilityLabel="Số tiền mỗi lần mỗi khác" value={bill} onValueChange={setBill} trackColor={{ true: c.accent }} />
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
      <Text style={{ fontSize: 14, color: c.muted }}>Chỉ áp dụng từ lần tới. Các khoản đã ghi giữ nguyên.</Text>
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
  empty: { fontSize: 14, paddingVertical: 16, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 6 },
  text: { fontSize: 16, fontWeight: '600' },
  bill: { flexDirection: 'row', justifyContent: 'flex-end', columnGap: 24 },
  hint: { fontSize: 14, marginTop: 8 },
  amount: { fontSize: 34, fontWeight: '700', minHeight: 52 },
  note: { fontSize: 16, minHeight: 44 },
  stop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 16 },
});
