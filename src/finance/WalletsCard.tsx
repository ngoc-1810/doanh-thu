import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useColors } from '../theme';
import { Badge, Button, Card, Divider, Icon, TextButton } from '../ui';
import { EntrySheet, walletIcon } from './EntrySheet';
import { CASH, entriesOf, formatVnd, totalBalance, walletBalances, walletsOf, type FinanceData } from './model';
import { WalletsSheet } from './WalletsSheet';

/** Số dư từng ví, sửa hoặc thêm ví, chuyển tiền giữa các ví. */
export function WalletsCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const [sheet, setSheet] = useState<'wallets' | 'transfer' | null>(null);
  const close = () => setSheet(null);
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
        <TextButton label="Sửa, thêm ví" onPress={() => setSheet('wallets')} />
      </View>
      <Divider />
      <View style={styles.wallet}>
        <Badge icon="cash" color="#A65A00" />
        <Text style={[styles.name, { color: c.text }]}>Tiền mặt</Text>
        {amount(balances[CASH])}
      </View>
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
          <View key={b.id} style={styles.bank}>
            <Badge icon={walletIcon(b.id)} color="#1B6CB0" size={32} />
            <Text style={[styles.name, { color: c.text }]}>{b.name}</Text>
            {amount(balances[b.id])}
          </View>
        ))}
      <View style={styles.action}>
        {isNew ? (
          <Button label="Nhập số tiền đang có" onPress={() => setSheet('wallets')} />
        ) : (
          <Button soft icon="swap-horizontal" label="Chuyển tiền giữa các ví" onPress={() => setSheet('transfer')} />
        )}
      </View>
      {sheet === 'wallets' && <WalletsSheet data={data} onClose={close} />}
      {sheet === 'transfer' && <EntrySheet data={data} initialKind="transfer" onClose={close} />}
    </Card>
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
  action: { paddingVertical: 10 },
});
