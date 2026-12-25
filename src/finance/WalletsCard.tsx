import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useColors } from '../theme';
import { Badge, Button, Card, Divider, ErrorText, Icon, Sheet, TextButton } from '../ui';
import { walletIcon } from './EntrySheet';
import { useFinance } from './FinanceContext';
import {
  adjustBalance, CASH, entriesOf, formatVnd, toDateString, totalBalance, walletBalances, walletsOf, type Bank, type FinanceData,
} from './model';
import { MoneyInput } from './MoneyInput';
import { WalletsSheet } from './WalletsSheet';

/** Số dư từng ví, chạm một ví để chỉnh số dư; sửa hoặc thêm ví. */
export function WalletsCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const [editing, setEditing] = useState(false);
  const [adjusting, setAdjusting] = useState<Bank | null>(null);
  const [showBanks, setShowBanks] = useState(false);
  const balances = walletBalances(data);
  const isNew =
    entriesOf(data).length === 0 && Object.values(data.openingBalances).every((v) => v === 0);

  const amount = (value: number) => (
    <Text style={[styles.amount, { color: value < 0 ? c.danger : c.text }]}>{formatVnd(value)}</Text>
  );

  return (
    <Card>
      <View style={styles.row}>
        <Text accessibilityRole="header" style={[styles.heading, styles.flex, { color: c.text }]}>
          Ví của tôi
        </Text>
        <TextButton label="Sửa, thêm ví" onPress={() => setEditing(true)} />
      </View>
      <Divider />
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Chỉnh số dư"
        onPress={() => setAdjusting({ id: CASH, name: 'Tiền mặt' })}
        style={styles.wallet}
      >
        <Badge icon="cash" color="#A65A00" />
        <Text style={[styles.name, { color: c.text }]}>Tiền mặt</Text>
        {amount(balances[CASH])}
      </Pressable>
      <Divider />
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: showBanks }}
        onPress={() => setShowBanks(!showBanks)}
        style={styles.wallet}
      >
        <Badge icon="bank" color="#1B6CB0" />
        <View style={[styles.flex, styles.accounts]}>
          <Text style={[styles.text, { color: c.text }]}>Tiền tài khoản</Text>
          <Icon name={showBanks ? 'chevron-up' : 'chevron-down'} color={c.muted} size={22} />
        </View>
        {amount(totalBalance(data) - balances[CASH])}
      </Pressable>
      {showBanks &&
        walletsOf(data).filter((w) => w.id !== CASH).map((b) => (
          <Pressable
            key={b.id}
            accessibilityRole="button"
            accessibilityHint="Chỉnh số dư"
            onPress={() => setAdjusting(b)}
            style={styles.bank}
          >
            <Badge icon={walletIcon(b.id)} color="#1B6CB0" size={32} />
            <Text style={[styles.name, { color: c.text }]}>{b.name}</Text>
            {amount(balances[b.id])}
          </Pressable>
        ))}
      {isNew && (
        <View style={styles.action}>
          <Button label="Nhập số tiền đang có" onPress={() => setEditing(true)} />
        </View>
      )}
      {editing && <WalletsSheet data={data} onClose={() => setEditing(false)} />}
      {adjusting && (
        <BalanceSheet wallet={adjusting} balance={balances[adjusting.id]} onClose={() => setAdjusting(null)} />
      )}
    </Card>
  );
}

function BalanceSheet({ wallet, balance, onClose }: { wallet: Bank; balance: number; onClose: () => void }) {
  const c = useColors();
  const { update } = useFinance();
  const [actual, setActual] = useState(Math.max(balance, 0));
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    try {
      update((d) => adjustBalance(d, wallet.id, actual, toDateString(new Date())));
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Sheet title={wallet.name} closeLabel="Huỷ" onClose={onClose} onSave={save}>
      <ErrorText>{error}</ErrorText>
      <Card>
        <Text style={[styles.hint, { color: c.muted }]}>Số tiền thật đang có</Text>
        <View style={styles.row}>
          <MoneyInput
            label="Số tiền thật đang có"
            style={[styles.actual, styles.flex, { color: c.text }]}
            value={actual}
            onChange={setActual}
            autoFocus
          />
          <Text style={[styles.actual, { color: c.text }]}>đ</Text>
        </View>
      </Card>
      <Text style={{ fontSize: 15, color: c.muted }}>
        App đang tính {formatVnd(balance)}. Phần chênh lệch được ghi thành một khoản thu hoặc chi hôm nay.
      </Text>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  heading: { fontSize: 17, fontWeight: '700' },
  wallet: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 6 },
  bank: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingLeft: 20 },
  accounts: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  text: { fontSize: 16, fontWeight: '600', flexShrink: 1 },
  name: { flex: 1, fontSize: 16, fontWeight: '600' },
  amount: { fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
  hint: { fontSize: 14, marginTop: 8 },
  actual: { fontSize: 32, fontWeight: '700', minHeight: 52 },
  action: { paddingVertical: 10 },
});
