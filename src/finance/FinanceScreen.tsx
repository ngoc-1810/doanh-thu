import { useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, useColorScheme, View,
} from 'react-native';

import { useFinance } from './FinanceContext';
import {
  addCategory, addTransaction, addTransfer, CASH, entriesOf, formatVnd, newId, parseVnd,
  removeEntry, setWallets, spentByCategory, toDateString, totalBalance, walletBalances, walletsOf,
  type FinanceData, type Transaction, type TransactionKind, type Transfer, type WalletId,
} from './model';

export function FinanceScreen() {
  const styles = useStyles();
  const { data, error } = useFinance();

  if (!data) {
    return (
      <View style={styles.center}>
        {error ? <Text style={styles.error}>{error}</Text> : <ActivityIndicator />}
      </View>
    );
  }

  return (
    <FlatList
      style={styles.screen}
      automaticallyAdjustKeyboardInsets
      data={entriesOf(data)}
      keyExtractor={(t) => t.id}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <View style={styles.sections}>
          {error && <Text style={styles.error}>{error}</Text>}
          <Balances data={data} />
          <TransactionForm data={data} />
          <CategorySpending data={data} />
          <Text style={styles.heading}>Đã ghi</Text>
        </View>
      }
      ListEmptyComponent={<Text style={styles.muted}>Chưa có khoản nào.</Text>}
      renderItem={({ item }) => <EntryRow entry={item} data={data} />}
    />
  );
}

function Balances({ data }: { data: FinanceData }) {
  const styles = useStyles();
  const isNew =
    entriesOf(data).length === 0 && Object.values(data.openingBalances).every((v) => v === 0);
  const [editing, setEditing] = useState(isNew);
  const [showBanks, setShowBanks] = useState(false);
  const balances = walletBalances(data);
  const total = totalBalance(data);

  const amount = (value: number, style: object) => (
    <Text style={[style, value < 0 && styles.negative]}>{formatVnd(value)}</Text>
  );

  return (
    <View style={styles.card}>
      <Text style={styles.muted}>Tổng tiền</Text>
      {amount(total, styles.total)}
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text style={styles.muted}>Tiền mặt</Text>
          {amount(balances[CASH], styles.balance)}
        </View>
        <Pressable
          style={styles.flex}
          accessibilityRole="button"
          accessibilityState={{ expanded: showBanks }}
          onPress={() => setShowBanks(!showBanks)}
        >
          <Text style={styles.link}>Tiền tài khoản {showBanks ? '▴' : '▾'}</Text>
          {amount(total - balances[CASH], styles.balance)}
        </Pressable>
      </View>
      {showBanks &&
        data.banks.map((b) => (
          <View key={b.id} style={styles.row}>
            <Text style={[styles.text, styles.flex]}>{b.name}</Text>
            {amount(balances[b.id], styles.text)}
          </View>
        ))}
      {editing ? (
        <WalletsForm data={data} onClose={() => setEditing(false)} />
      ) : (
        <TextButton label="Sửa ví, thêm ngân hàng" onPress={() => setEditing(true)} />
      )}
    </View>
  );
}

function WalletsForm({ data, onClose }: { data: FinanceData; onClose: () => void }) {
  const styles = useStyles();
  const { update } = useFinance();
  const [banks, setBanks] = useState(data.banks);
  const [opening, setOpening] = useState(data.openingBalances);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    try {
      update((d) => setWallets(d, banks, opening));
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <>
      <Text style={styles.muted}>
        Số dư ban đầu là số tiền trong ví trước khoản đầu tiên bạn ghi cho ví đó.
      </Text>
      <MoneyInput
        label="Tiền mặt ban đầu"
        value={opening[CASH]}
        onChange={(value) => setOpening({ ...opening, [CASH]: value })}
      />
      {banks.map((b, i) => (
        <View key={b.id}>
          <Text style={styles.label}>Tên ngân hàng {i + 1}</Text>
          <TextInput
            style={styles.input}
            accessibilityLabel={`Tên ngân hàng ${i + 1}`}
            placeholder="Ví dụ Vietcombank"
            placeholderTextColor={styles.muted.color}
            value={b.name}
            onChangeText={(name) => setBanks(banks.map((x) => (x.id === b.id ? { ...x, name } : x)))}
            maxLength={30}
          />
          <MoneyInput
            label={`Số dư ban đầu ngân hàng ${i + 1}`}
            value={opening[b.id]}
            onChange={(value) => setOpening({ ...opening, [b.id]: value })}
          />
        </View>
      ))}
      <TextButton
        label="+ Thêm ngân hàng"
        onPress={() => {
          const id = newId();
          setBanks([...banks, { id, name: '' }]);
          setOpening({ ...opening, [id]: 0 });
        }}
      />
      {error && (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
      <Button label="Lưu ví" onPress={save} />
      <TextButton label="Huỷ" onPress={onClose} />
    </>
  );
}

const WALLET_LABEL = { expense: 'Trả bằng', income: 'Nhận vào', transfer: 'Từ' };
const SAVE_LABEL = {
  expense: 'Lưu khoản chi', income: 'Lưu khoản thu', transfer: 'Lưu chuyển tiền',
};

function TransactionForm({ data }: { data: FinanceData }) {
  const styles = useStyles();
  const { update } = useFinance();
  const [kind, setKind] = useState<TransactionKind | 'transfer'>('expense');
  const [amount, setAmount] = useState(0);
  const [wallet, setWallet] = useState<WalletId>(CASH);
  const [toWallet, setToWallet] = useState<WalletId | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [daysAgo, setDaysAgo] = useState(0);
  const [newCategory, setNewCategory] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const day = new Date();
  day.setDate(day.getDate() - daysAgo);
  const date = toDateString(day);

  // Lỗi nhập liệu từ model hiện ngay dưới form.
  const attempt = (change: (d: FinanceData) => FinanceData, onDone: () => void) => {
    try {
      update(change);
      setError(null);
      onDone();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const saveCategory = () =>
    attempt(
      (d) => {
        const next = addCategory(d, newCategory ?? '');
        setCategoryId(next.categories[next.categories.length - 1].id);
        return next;
      },
      () => setNewCategory(null),
    );

  const save = () =>
    attempt(
      (d) =>
        kind === 'transfer'
          ? addTransfer(d, { from: wallet, to: toWallet ?? '', amount, note, date })
          : addTransaction(d, { kind, amount, wallet, categoryId, note, date }),
      () => {
        setAmount(0);
        setNote('');
      },
    );

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>Ghi khoản mới</Text>
      <View style={styles.chips}>
        <Chip label="Chi" selected={kind === 'expense'} onPress={() => setKind('expense')} />
        <Chip label="Thu" selected={kind === 'income'} onPress={() => setKind('income')} />
        <Chip
          label="Chuyển tiền"
          selected={kind === 'transfer'}
          onPress={() => setKind('transfer')}
        />
      </View>
      <MoneyInput label="Số tiền" value={amount} onChange={setAmount} />
      <Text style={styles.label}>{WALLET_LABEL[kind]}</Text>
      <View style={styles.chips}>
        {walletsOf(data).map((w) => (
          <Chip
            key={w.id}
            label={w.name}
            selected={wallet === w.id}
            onPress={() => setWallet(w.id)}
          />
        ))}
      </View>
      {kind === 'transfer' && (
        <>
          <Text style={styles.label}>Đến</Text>
          <View style={styles.chips}>
            {walletsOf(data)
              .filter((w) => w.id !== wallet)
              .map((w) => (
                <Chip
                  key={w.id}
                  label={w.name}
                  selected={toWallet === w.id}
                  onPress={() => setToWallet(w.id)}
                />
              ))}
          </View>
        </>
      )}
      {kind === 'expense' && (
        <>
          <Text style={styles.label}>Khoản nhỏ</Text>
          <View style={styles.chips}>
            {data.categories.map((c) => (
              <Chip
                key={c.id}
                label={c.name}
                selected={categoryId === c.id}
                onPress={() => setCategoryId(c.id)}
              />
            ))}
            {newCategory === null && (
              <TextButton label="+ Thêm khoản" onPress={() => setNewCategory('')} />
            )}
          </View>
          {newCategory !== null && (
            <View style={styles.row}>
              <TextInput
                style={[styles.input, styles.flex]}
                accessibilityLabel="Tên khoản nhỏ mới"
                placeholder="Tên khoản, ví dụ Cà phê"
                placeholderTextColor={styles.muted.color}
                value={newCategory}
                onChangeText={setNewCategory}
                onSubmitEditing={saveCategory}
                maxLength={30}
                autoFocus
              />
              <TextButton label="Thêm" onPress={saveCategory} />
              <TextButton label="Huỷ" onPress={() => setNewCategory(null)} />
            </View>
          )}
        </>
      )}
      <Text style={styles.label}>Ngày</Text>
      <View style={styles.row}>
        <TextButton label="‹ Hôm trước" onPress={() => setDaysAgo(daysAgo + 1)} />
        <Text style={styles.date}>{daysAgo === 0 ? 'Hôm nay' : showDate(date)}</Text>
        {daysAgo > 0 && <TextButton label="Hôm sau ›" onPress={() => setDaysAgo(daysAgo - 1)} />}
      </View>
      <Text style={styles.label}>Ghi chú (không bắt buộc)</Text>
      <TextInput
        style={styles.input}
        accessibilityLabel="Ghi chú"
        value={note}
        onChangeText={setNote}
        maxLength={100}
      />
      {error && (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
      <Button label={SAVE_LABEL[kind]} onPress={save} />
    </View>
  );
}

function CategorySpending({ data }: { data: FinanceData }) {
  const styles = useStyles();
  const month = toDateString(new Date()).slice(0, 7);
  const spent = spentByCategory(data.transactions.filter((t) => t.date.startsWith(month)));
  const rows = data.categories.filter((c) => spent[c.id]);
  if (rows.length === 0) return null;

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>Đã chi tháng này</Text>
      {rows
        .sort((a, b) => spent[b.id] - spent[a.id])
        .map((c) => (
          <View key={c.id} style={styles.row}>
            <Text style={[styles.text, styles.flex]}>{c.name}</Text>
            <Text style={styles.text}>{formatVnd(spent[c.id])}</Text>
          </View>
        ))}
    </View>
  );
}

function EntryRow({ entry: t, data }: { entry: Transaction | Transfer; data: FinanceData }) {
  const styles = useStyles();
  const { update } = useFinance();
  const [confirming, setConfirming] = useState(false);
  const walletName = (id: WalletId) => walletsOf(data).find((w) => w.id === id)?.name;
  let title = 'Chuyển tiền';
  let sign = '';
  let wallet: string | undefined;
  if ('from' in t) {
    wallet = `${walletName(t.from)} → ${walletName(t.to)}`;
  } else {
    wallet = walletName(t.wallet);
    sign = t.kind === 'income' ? '+' : '-';
    title =
      t.kind === 'income'
        ? 'Khoản thu'
        : (data.categories.find((c) => c.id === t.categoryId)?.name ?? 'Khoản chi');
  }

  return (
    <View style={styles.transaction}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text style={styles.text}>{title}</Text>
          <Text style={styles.muted}>
            {[showDate(t.date), wallet, t.note].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <Text style={[styles.text, sign === '+' && styles.income]}>
          {sign}
          {formatVnd(t.amount)}
        </Text>
        {!confirming && (
          <TextButton
            label="Xoá"
            accessibilityLabel={`Xoá ${title} ${formatVnd(t.amount)}`}
            onPress={() => setConfirming(true)}
          />
        )}
      </View>
      {confirming && (
        <View style={styles.row}>
          <Text style={[styles.text, styles.flex]}>Xoá hẳn khoản này?</Text>
          <TextButton label="Xoá hẳn" onPress={() => update((d) => removeEntry(d, t.id))} />
          <TextButton label="Giữ lại" onPress={() => setConfirming(false)} />
        </View>
      )}
    </View>
  );
}

function MoneyInput(props: { label: string; value: number; onChange: (value: number) => void }) {
  const styles = useStyles();
  return (
    <View>
      <Text style={styles.label}>{props.label}</Text>
      <TextInput
        style={styles.input}
        accessibilityLabel={props.label}
        keyboardType="number-pad"
        placeholder="0"
        placeholderTextColor={styles.muted.color}
        value={props.value === 0 ? '' : formatVnd(props.value).replace(' đ', '')}
        onChangeText={(text) => props.onChange(parseVnd(text))}
      />
    </View>
  );
}

function Chip(props: { label: string; selected: boolean; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: props.selected }}
      onPress={props.onPress}
      style={[styles.chip, props.selected && styles.chipSelected]}
    >
      <Text style={[styles.text, props.selected && styles.onAccent]}>{props.label}</Text>
    </Pressable>
  );
}

function Button(props: { label: string; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="button" onPress={props.onPress} style={styles.button}>
      <Text style={[styles.text, styles.onAccent]}>{props.label}</Text>
    </Pressable>
  );
}

function TextButton(props: { label: string; onPress: () => void; accessibilityLabel?: string }) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel}
      onPress={props.onPress}
      style={styles.textButton}
    >
      <Text style={styles.link}>{props.label}</Text>
    </Pressable>
  );
}

function showDate(date: string): string {
  return date.split('-').reverse().join('/');
}

export const light = {
  background: '#f3f5f4', card: '#fff', text: '#1b211e', muted: '#5d6661', border: '#8b9590',
  accent: '#17694a', onAccent: '#fff', danger: '#b3261e',
};
export const dark: typeof light = {
  background: '#101412', card: '#1c2320', text: '#e8edea', muted: '#a3aea8', border: '#6f7a74',
  accent: '#7fd1ac', onAccent: '#0d2a1d', danger: '#ffb4ab',
};

const createStyles = (c: typeof light) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
    content: { padding: 16, paddingBottom: 40 },
    sections: { gap: 16, marginBottom: 8 },
    card: { backgroundColor: c.card, borderRadius: 12, padding: 16, gap: 10 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    flex: { flex: 1 },
    heading: { fontSize: 18, fontWeight: '600', color: c.text },
    text: { fontSize: 16, color: c.text },
    label: { fontSize: 14, color: c.muted, marginBottom: 2 },
    muted: { fontSize: 14, color: c.muted },
    total: { fontSize: 32, fontWeight: '700', color: c.text },
    balance: { fontSize: 18, fontWeight: '600', color: c.text },
    negative: { color: c.danger },
    income: { color: c.accent },
    error: { fontSize: 15, color: c.danger },
    date: { fontSize: 16, color: c.text },
    input: {
      borderWidth: 1, borderColor: c.border, borderRadius: 8, paddingHorizontal: 12,
      minHeight: 44, fontSize: 16, color: c.text,
    },
    chip: {
      borderWidth: 1, borderColor: c.border, borderRadius: 22, paddingHorizontal: 16,
      minHeight: 44, justifyContent: 'center',
    },
    chipSelected: { backgroundColor: c.accent, borderColor: c.accent },
    onAccent: { color: c.onAccent, fontWeight: '600' },
    button: {
      backgroundColor: c.accent, borderRadius: 8, minHeight: 48, alignItems: 'center',
      justifyContent: 'center',
    },
    textButton: { minHeight: 44, justifyContent: 'center' },
    link: { fontSize: 15, fontWeight: '600', color: c.accent },
    transaction: { backgroundColor: c.card, borderRadius: 12, padding: 12, marginTop: 8 },
  });

const lightStyles = createStyles(light);
const darkStyles = createStyles(dark);

function useStyles() {
  return useColorScheme() === 'dark' ? darkStyles : lightStyles;
}
