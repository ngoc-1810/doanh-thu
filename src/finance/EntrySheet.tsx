import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { DateField } from '../schedule/date-field';
import { useColors } from '../theme';
import {
  Badge, Card, Divider, ErrorText, Icon, OptionRow, SectionTitle, Segmented, Sheet, TextButton,
  type IconName,
} from '../ui';
import { lookOf } from './category-look';
import { CategoryEditor } from './CategoryEditor';
import { useFinance } from './FinanceContext';
import {
  addTransaction, addTransfer, CASH, removeEntry, toDateString, walletsOf, type FinanceData,
  type Transaction, type TransactionKind, type Transfer, type WalletId,
} from './model';
import { MoneyInput } from './MoneyInput';

export type EntryKind = TransactionKind | 'transfer';

const KINDS = [
  { value: 'expense', label: 'Khoản chi' },
  { value: 'income', label: 'Khoản thu' },
  { value: 'transfer', label: 'Chuyển tiền' },
] as const;
const WALLET_LABEL = { expense: 'Trả bằng', income: 'Nhận vào', transfer: 'Từ ví' };

/** Ghi khoản mới, hoặc sửa, xoá khoản đã ghi khi có `entry`. */
export function EntrySheet(props: {
  data: FinanceData; initialKind?: EntryKind; entry?: Transaction | Transfer; onClose: () => void;
}) {
  const { data, entry } = props;
  const transfer = entry && 'from' in entry ? entry : undefined;
  const transaction = entry && 'kind' in entry ? entry : undefined;
  const c = useColors();
  const { update } = useFinance();
  const [today] = useState(() => new Date());
  const [kind, setKind] = useState<EntryKind>(
    transfer ? 'transfer' : (transaction?.kind ?? props.initialKind ?? 'expense'),
  );
  const [amount, setAmount] = useState(entry?.amount ?? 0);
  const [wallet, setWallet] = useState<WalletId>(transfer?.from ?? transaction?.wallet ?? CASH);
  const [toWallet, setToWallet] = useState<WalletId | null>(transfer?.to ?? null);
  const [categoryId, setCategoryId] = useState<string | null>(transaction?.categoryId ?? null);
  const [note, setNote] = useState(entry?.note ?? '');
  const [date, setDate] = useState(() => entry?.date ?? toDateString(today));
  const [open, setOpen] = useState<'from' | 'to' | null>(null);
  const [addingCategory, setAddingCategory] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Lỗi nhập liệu từ model hiện ngay trên form.
  const save = () => {
    try {
      update((d) => {
        // Sửa là thay khoản cũ bằng khoản mới cùng id, nên đổi được cả loại thu, chi, chuyển tiền.
        const rest = entry ? removeEntry(d, entry.id) : d;
        return kind === 'transfer'
          ? addTransfer(rest, { from: wallet, to: toWallet ?? '', amount, note, date }, entry?.id)
          : addTransaction(rest, { kind, amount, wallet, categoryId, note, date }, entry?.id);
      });
      props.onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const walletRow = (
    side: 'from' | 'to', label: string, value: WalletId | null, pick: (id: WalletId) => void,
  ) => {
    const wallets = walletsOf(data).filter((w) => side === 'from' || w.id !== wallet);
    const chosen = wallets.find((w) => w.id === value);
    return (
      <>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open === side }}
          onPress={() => setOpen(open === side ? null : side)}
          style={styles.row}
        >
          <Badge icon={walletIcon(chosen?.id ?? '')} color="#A65A00" size={36} />
          <Text style={[styles.flex, styles.text, { color: c.text }]}>{label}</Text>
          <Text style={[styles.value, { color: chosen ? c.text : c.muted }]} numberOfLines={1}>
            {chosen?.name ?? 'Chọn ví'}
          </Text>
          <Icon name={open === side ? 'chevron-up' : 'chevron-down'} color={c.muted} />
        </Pressable>
        {open === side && (
          <View accessibilityRole="radiogroup" style={styles.wallets}>
            {wallets.map((w) => (
              <OptionRow
                key={w.id}
                label={w.name}
                icon={walletIcon(w.id)}
                color={c.accent}
                selected={w.id === value}
                onPress={() => {
                  pick(w.id);
                  setOpen(null);
                }}
              />
            ))}
          </View>
        )}
      </>
    );
  };

  const amountColor = { expense: c.danger, income: c.income, transfer: c.text }[kind];

  return (
    <Sheet title={entry ? 'Sửa khoản' : 'Ghi khoản mới'} closeLabel="Huỷ" onClose={props.onClose} onSave={save}>
      <Segmented options={KINDS} value={kind} onChange={setKind} />
      <ErrorText>{error}</ErrorText>
      <Card>
        <Text style={[styles.label, { color: c.muted }]}>Số tiền</Text>
        <View style={styles.amountRow}>
          <MoneyInput
            label="Số tiền"
            style={[styles.amount, styles.flex, { color: amountColor }]}
            value={amount}
            onChange={(value) => {
              setAmount(value);
              setError(null);
            }}
            autoFocus={!entry}
          />
          <Text style={[styles.amount, { color: amountColor }]}>đ</Text>
        </View>
      </Card>
      <Card>
        {walletRow('from', WALLET_LABEL[kind], wallet, (id) => {
          setWallet(id);
          if (id === toWallet) setToWallet(null);
        })}
        <Divider />
        {kind === 'transfer' && (
          <>
            {walletRow('to', 'Đến ví', toWallet, setToWallet)}
            <Divider />
          </>
        )}
        <View style={styles.row}>
          <Badge icon="calendar-month" color="#1B6CB0" size={36} />
          <Text style={[styles.flex, styles.text, { color: c.text }]}>Ngày</Text>
          <DateField mode="date" day={date} time="00:00" onDay={setDate} onTime={() => {}} max={today} />
        </View>
        <Divider />
        <View style={styles.row}>
          <Badge icon="pencil" color="#4F6470" size={36} />
          <TextInput
            style={[styles.flex, styles.text, styles.note, { color: c.text }]}
            accessibilityLabel="Ghi chú"
            placeholder="Ghi chú (không bắt buộc)"
            placeholderTextColor={c.muted}
            value={note}
            onChangeText={setNote}
            maxLength={100}
          />
        </View>
      </Card>
      {kind === 'expense' && (
        <View>
          <SectionTitle
            title="Khoản nhỏ"
            right={!addingCategory && <TextButton label="Thêm khoản" onPress={() => setAddingCategory(true)} />}
          />
          {addingCategory ? (
            <CategoryEditor
              onCancel={() => setAddingCategory(false)}
              onSaved={(id) => {
                setCategoryId(id);
                setAddingCategory(false);
              }}
            />
          ) : (
            <Card>
              {data.categories.map((category, i) => (
                <View key={category.id}>
                  {i > 0 && <Divider />}
                  <OptionRow
                    label={category.name}
                    {...lookOf(category)}
                    selected={category.id === categoryId}
                    onPress={() => {
                      setCategoryId(category.id);
                      setError(null);
                    }}
                  />
                </View>
              ))}
            </Card>
          )}
        </View>
      )}
      {entry && (
        <View style={styles.remove}>
          {confirming ? (
            <>
              <Text style={[styles.text, { color: c.text }]}>Xoá hẳn khoản này?</Text>
              <TextButton
                danger
                label="Xoá hẳn"
                onPress={() => {
                  update((d) => removeEntry(d, entry.id));
                  props.onClose();
                }}
              />
              <TextButton label="Giữ lại" onPress={() => setConfirming(false)} />
            </>
          ) : (
            <TextButton danger label="Xoá khoản này" onPress={() => setConfirming(true)} />
          )}
        </View>
      )}
    </Sheet>
  );
}

export const walletIcon = (id: WalletId): IconName => (id === CASH ? 'cash' : 'bank');

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  text: { fontSize: 16 },
  value: { fontSize: 16, fontWeight: '600', flexShrink: 1 },
  label: { fontSize: 14, marginTop: 8 },
  amountRow: { flexDirection: 'row', alignItems: 'center' },
  amount: { fontSize: 32, fontWeight: '700', minHeight: 52, lineHeight: 40, paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  note: { minHeight: 44 },
  remove: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 16 },
  wallets: { paddingLeft: 20, paddingBottom: 4 },
});
