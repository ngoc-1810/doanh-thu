import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { DateField } from '../schedule/date-field';
import { useColors } from '../theme';
import {
  Badge, Button, Card, Divider, ErrorText, Icon, OptionRow, SectionTitle, Segmented, Sheet, TextButton,
  type IconName,
} from '../ui';
import { lookOf } from './category-look';
import { CategoryEditor } from './CategoryEditor';
import { useFinance } from './FinanceContext';
import {
  addDebt, addMonthly, addTransaction, addTransfer, CASH, DEBT_NAME, moneyIn, removeEntry, toDateString, walletsOf, type FinanceData,
  type DebtType, type Entry, type TransactionKind, type WalletId,
} from './model';
import { MoneyInput } from './MoneyInput';
import { canScan, receiptMessage, scanReceipt } from './receipt';

export type EntryKind = TransactionKind | 'transfer' | 'debt';

const KINDS = [
  { value: 'expense', label: 'Chi' },
  { value: 'income', label: 'Thu' },
  { value: 'transfer', label: 'Chuyển' },
  { value: 'debt', label: 'Vay nợ' },
] as const;
const DEBT_TYPES = (Object.keys(DEBT_NAME) as DebtType[]).map((value) => ({ value, label: DEBT_NAME[value] }));

/** Ghi khoản mới, hoặc sửa, xoá khoản đã ghi khi có `entry`. */
export function EntrySheet(props: {
  data: FinanceData; initialKind?: EntryKind; entry?: Entry; onClose: () => void;
}) {
  const { data, entry } = props;
  const transfer = entry && 'from' in entry ? entry : undefined;
  const debt = entry && 'person' in entry ? entry : undefined;
  const transaction = entry && 'kind' in entry ? entry : undefined;
  const c = useColors();
  const { update } = useFinance();
  const [today] = useState(() => new Date());
  const [kind, setKind] = useState<EntryKind>(
    transfer ? 'transfer' : debt ? 'debt' : (transaction?.kind ?? props.initialKind ?? 'expense'),
  );
  const [amount, setAmount] = useState(entry?.amount ?? 0);
  const [wallet, setWallet] = useState<WalletId>(transfer?.from ?? transaction?.wallet ?? debt?.wallet ?? CASH);
  const [toWallet, setToWallet] = useState<WalletId | null>(transfer?.to ?? null);
  const [categoryId, setCategoryId] = useState<string | null>(transaction?.categoryId ?? null);
  const [debtType, setDebtType] = useState<DebtType>(debt?.type ?? 'lend');
  const [person, setPerson] = useState(debt?.person ?? '');
  const [monthly, setMonthly] = useState(false);
  const [note, setNote] = useState(entry?.note ?? '');
  const [date, setDate] = useState(() => entry?.date ?? toDateString(today));
  const [open, setOpen] = useState<'from' | 'to' | null>(null);
  const [addingCategory, setAddingCategory] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [scan, setScan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const scanFrom = async (from: 'camera' | 'library') => {
    setError(null);
    setScan('Đang đọc hóa đơn...');
    try {
      const receipt = await scanReceipt(from, toDateString(new Date()));
      if (receipt?.amount) setAmount(receipt.amount);
      if (receipt?.date) setDate(receipt.date);
      setScan(receipt && receiptMessage(receipt));
    } catch (e) {
      setScan(null);
      setError((e as Error).message);
    }
  };

  // Lỗi nhập liệu từ model hiện ngay trên form.
  const save = () => {
    try {
      update((d) => {
        // Sửa là thay khoản cũ bằng khoản mới cùng id, nên đổi được cả loại thu, chi, chuyển tiền.
        const rest = entry ? removeEntry(d, entry.id) : d;
        if (kind === 'transfer') {
          return addTransfer(rest, { from: wallet, to: toWallet ?? '', amount, note, date }, entry?.id);
        }
        if (kind === 'debt') {
          return addDebt(rest, { type: debtType, person, amount, wallet, note, date }, entry?.id);
        }
        const input = { kind, amount, wallet, categoryId, note, date };
        return monthly
          ? addMonthly(rest, input, toDateString(new Date()))
          : addTransaction(rest, input, entry?.id);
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

  const amountColor = { expense: c.danger, income: c.income, transfer: c.text, debt: c.text }[kind];
  const walletLabel =
    kind === 'transfer'
      ? 'Từ ví'
      : kind === 'income' || (kind === 'debt' && moneyIn(debtType)) ? 'Nhận vào' : 'Trả bằng';

  return (
    <Sheet title={entry ? 'Sửa khoản' : 'Ghi khoản mới'} closeLabel="Huỷ" onClose={props.onClose} onSave={save}>
      <Segmented options={KINDS} value={kind} onChange={setKind} />
      {kind === 'debt' && <Segmented options={DEBT_TYPES} value={debtType} onChange={setDebtType} />}
      {canScan && !entry && kind === 'expense' && (
        <View style={styles.scan}>
          <View style={styles.flex}>
            <Button soft icon="camera" label="Quét hóa đơn" onPress={() => scanFrom('camera')} />
          </View>
          <Button soft icon="image" label="Chọn ảnh" onPress={() => scanFrom('library')} />
        </View>
      )}
      {scan && (
        <Text accessibilityLiveRegion="polite" style={{ fontSize: 15, color: c.text }}>
          {scan}
        </Text>
      )}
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
        {walletRow('from', walletLabel, wallet, (id) => {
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
        {kind === 'debt' && (
          <>
            <View style={styles.row}>
              <Badge icon="account" color="#6A4BB0" size={36} />
              <TextInput
                style={[styles.flex, styles.text, styles.note, { color: c.text }]}
                accessibilityLabel="Tên người"
                placeholder="Tên người, ví dụ Nam"
                placeholderTextColor={c.muted}
                value={person}
                onChangeText={setPerson}
                maxLength={30}
              />
            </View>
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
        {!entry && (kind === 'expense' || kind === 'income') && (
          <>
            <Divider />
            <View style={styles.row}>
              <Badge icon="calendar-sync" color="#1E7A3C" size={36} />
              <View style={styles.flex}>
                <Text style={[styles.text, { color: c.text }]}>Lặp lại hằng tháng</Text>
                <Text style={{ fontSize: 13, color: c.muted }}>App tự ghi vào ngày này mỗi tháng</Text>
              </View>
              <Switch
                accessibilityLabel="Lặp lại hằng tháng"
                value={monthly}
                onValueChange={setMonthly}
                trackColor={{ true: c.accent }}
              />
            </View>
          </>
        )}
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
            <View accessibilityRole="radiogroup" style={styles.grid}>
              {data.categories
                .filter((x) => !x.deleted || x.id === categoryId)
                .map((category) => {
                  const selected = category.id === categoryId;
                  return (
                    <Pressable
                      key={category.id}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      onPress={() => {
                        setCategoryId(category.id);
                        setError(null);
                      }}
                      style={[styles.tile, { backgroundColor: c.card, borderColor: selected ? c.accent : c.card }]}
                    >
                      <Badge {...lookOf(category)} size={36} />
                      <Text
                        numberOfLines={2}
                        style={[styles.tileText, { color: c.text, fontWeight: selected ? '700' : '500' }]}
                      >
                        {category.name}
                      </Text>
                    </Pressable>
                  );
                })}
            </View>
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    width: '31.5%', minHeight: 88, borderRadius: 12, borderWidth: 2, padding: 6, gap: 6,
    alignItems: 'center', justifyContent: 'center',
  },
  tileText: { fontSize: 13, textAlign: 'center' },
  scan: { flexDirection: 'row', gap: 12 },
  remove: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 16 },
  wallets: { paddingLeft: 20, paddingBottom: 4 },
});
