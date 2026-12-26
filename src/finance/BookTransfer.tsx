import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useColors } from '../theme';
import { Button, Card, ErrorText, OptionRow, TextButton } from '../ui';
import { moveToBook } from './books';
import { walletIcon } from './EntrySheet';
import { useFinance } from './FinanceContext';
import { CASH, toDateString, walletsOf, type FinanceData, type WalletId } from './model';
import { MoneyInput } from './MoneyInput';

/** Chuyển tiền từ sổ đang mở sang một ví của sổ khác. */
export function BookTransfer({ data, onDone }: { data: FinanceData; onDone: () => void }) {
  const c = useColors();
  const { update } = useFinance();
  const books = data.books ?? [];
  const [amount, setAmount] = useState(0);
  const [from, setFrom] = useState<WalletId>(CASH);
  const [bookId, setBookId] = useState(books[0].id);
  const [to, setTo] = useState<WalletId>(CASH);
  const [error, setError] = useState<string | null>(null);
  const target = books.find((b) => b.id === bookId) ?? books[0];

  const save = () => {
    try {
      update((d) => moveToBook(d, target.id, { amount, from, to, date: toDateString(new Date()) }));
      onDone();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const choices = (label: string, list: { id: string; name: string }[], value: string, pick: (id: string) => void, book?: boolean) => (
    <View accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text style={[styles.label, { color: c.muted }]}>{label}</Text>
      {list.map((x) => (
        <OptionRow
          key={x.id} label={x.name} icon={book ? 'notebook' : walletIcon(x.id)} color={c.accent}
          selected={x.id === value} onPress={() => pick(x.id)}
        />
      ))}
    </View>
  );

  return (
    <Card>
      <View style={styles.form}>
        <MoneyInput
          label="Số tiền chuyển" value={amount} onChange={setAmount} autoFocus
          style={[styles.input, { color: c.text, backgroundColor: c.background }]}
        />
        {choices('Từ ví', walletsOf(data), from, setFrom)}
        {books.length > 1 && choices('Sang sổ', books, target.id, (id) => { setBookId(id); setTo(CASH); }, true)}
        {choices(`Vào ví của ${target.name}`, walletsOf(target.data), to, setTo)}
        <ErrorText>{error}</ErrorText>
        <Button label="Chuyển tiền" onPress={save} />
        <View style={styles.cancel}><TextButton label="Huỷ" onPress={onDone} /></View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  form: { paddingVertical: 12, gap: 12 },
  label: { fontSize: 14 },
  input: { minHeight: 56, borderRadius: 14, paddingHorizontal: 14, fontSize: 26, fontWeight: '700' },
  cancel: { alignItems: 'center' },
});
