import { useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, useColorScheme, View,
} from 'react-native';

import { useFinance } from './FinanceContext';
import {
  addCategory, addTransaction, formatVnd, parseVnd, removeTransaction, setOpeningBalances,
  spentByCategory, toDateString, totalBalance, walletBalances, WALLETS,
  type FinanceData, type Transaction, type TransactionKind, type WalletId,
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
      data={data.transactions}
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
      renderItem={({ item }) => <TransactionRow transaction={item} data={data} />}
    />
  );
}

function Balances({ data }: { data: FinanceData }) {
  const styles = useStyles();
  const { update } = useFinance();
  const isNew =
    data.transactions.length === 0 &&
    data.openingBalances.cash === 0 &&
    data.openingBalances.account === 0;
  const [editing, setEditing] = useState(isNew);
  const [draft, setDraft] = useState(data.openingBalances);
  const balances = walletBalances(data);

  return (
    <View style={styles.card}>
      <Text style={styles.muted}>Tổng tiền</Text>
      <Text style={[styles.total, totalBalance(data) < 0 && styles.negative]}>
        {formatVnd(totalBalance(data))}
      </Text>
      <View style={styles.row}>
        {WALLETS.map((w) => (
          <View key={w.id} style={styles.flex}>
            <Text style={styles.muted}>{w.name}</Text>
            <Text style={[styles.balance, balances[w.id] < 0 && styles.negative]}>
              {formatVnd(balances[w.id])}
            </Text>
          </View>
        ))}
      </View>
      {editing ? (
        <>
          <Text style={styles.muted}>
            Số tiền bạn có trước khoản thu chi đầu tiên ghi trong app.
          </Text>
          {WALLETS.map((w) => (
            <MoneyInput
              key={w.id}
              label={`${w.name} ban đầu`}
              value={draft[w.id]}
              onChange={(value) => setDraft({ ...draft, [w.id]: value })}
            />
          ))}
          <Button
            label="Lưu số dư ban đầu"
            onPress={() => {
              update((d) => setOpeningBalances(d, draft));
              setEditing(false);
            }}
          />
        </>
      ) : (
        <TextButton
          label="Sửa số dư ban đầu"
          onPress={() => {
            setDraft(data.openingBalances);
            setEditing(true);
          }}
        />
      )}
    </View>
  );
}

function TransactionForm({ data }: { data: FinanceData }) {
  const styles = useStyles();
  const { update } = useFinance();
  const [kind, setKind] = useState<TransactionKind>('expense');
  const [amount, setAmount] = useState(0);
  const [wallet, setWallet] = useState<WalletId>('cash');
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
      (d) => addTransaction(d, { kind, amount, wallet, categoryId, note, date }),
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
      </View>
      <MoneyInput label="Số tiền" value={amount} onChange={setAmount} />
      <Text style={styles.label}>{kind === 'expense' ? 'Trả bằng' : 'Nhận vào'}</Text>
      <View style={styles.chips}>
        {WALLETS.map((w) => (
          <Chip
            key={w.id}
            label={w.name}
            selected={wallet === w.id}
            onPress={() => setWallet(w.id)}
          />
        ))}
      </View>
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
      <Button label={kind === 'expense' ? 'Lưu khoản chi' : 'Lưu khoản thu'} onPress={save} />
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

function TransactionRow({ transaction: t, data }: { transaction: Transaction; data: FinanceData }) {
  const styles = useStyles();
  const { update } = useFinance();
  const [confirming, setConfirming] = useState(false);
  const title =
    t.kind === 'income'
      ? 'Khoản thu'
      : (data.categories.find((c) => c.id === t.categoryId)?.name ?? 'Khoản chi');
  const wallet = WALLETS.find((w) => w.id === t.wallet)?.name;

  return (
    <View style={styles.transaction}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text style={styles.text}>{title}</Text>
          <Text style={styles.muted}>
            {[showDate(t.date), wallet, t.note].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <Text style={[styles.text, t.kind === 'income' && styles.income]}>
          {t.kind === 'income' ? '+' : '-'}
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
          <TextButton label="Xoá hẳn" onPress={() => update((d) => removeTransaction(d, t.id))} />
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
