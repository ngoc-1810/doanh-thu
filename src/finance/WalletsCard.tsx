import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Press } from '../motion';
import { useColors } from '../theme';
import { Badge, Button, Card, Divider, ErrorText, Icon, Progress, SectionTitle, Sheet, TextButton } from '../ui';
import { EntryRow } from './EntryRow';
import { EntrySheet, walletIcon } from './EntrySheet';
import { useFinance } from './FinanceContext';
import {
  adjustBalance, allWallets, cardDues, CASH, entriesOf, formatDate, formatVnd, searchEntries, setWallets, shownVnd, toDateString, totalBalance, walletBalances, walletsOf, type Bank, type FinanceData,
} from './model';
import { MoneyInput } from './MoneyInput';
import { WalletsSheet } from './WalletsSheet';

const LIMIT = 100;

/** Gợi ý khi đặt tên ví, chạm là điền sẵn. */
const BANKS = [
  'MB Bank', 'Vietcombank', 'Techcombank', 'VietinBank', 'BIDV', 'Agribank', 'ACB', 'VPBank', 'TPBank', 'Sacombank', 'VIB', 'HDBank', 'SHB', 'MSB',
  'OCB', 'MoMo', 'ZaloPay',
];

/** Số dư từng ví, chạm một ví để xem các khoản và chỉnh số dư; sửa hoặc thêm ví. */
export function WalletsCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const [editing, setEditing] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const [showBanks, setShowBanks] = useState(false);
  const balances = walletBalances(data);
  const banks = walletsOf(data).filter((w) => w.id !== CASH);
  const wallet = allWallets(data).find((w) => w.id === opened); // lấy từ dữ liệu mới nhất, để đổi tên xong thấy ngay
  const isNew =
    entriesOf(data).length === 0 && Object.values(data.openingBalances).every((v) => v === 0);

  const amount = (value: number) => (
    <Text style={[styles.amount, { color: value < 0 ? c.danger : c.text }]}>{shownVnd(data, value)}</Text>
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
      <Press
        accessibilityRole="button"
        accessibilityHint="Xem các khoản của ví"
        onPress={() => setOpened(CASH)}
        style={styles.wallet}
      >
        <Badge icon="cash" color="#A65A00" />
        <Text style={[styles.name, { color: c.text }]}>Tiền mặt</Text>
        {amount(balances[CASH])}
      </Press>
      <Divider />
      <Press
        accessibilityRole="button"
        accessibilityState={{ expanded: showBanks }}
        onPress={() => setShowBanks(!showBanks)}
        style={styles.wallet}
      >
        <Badge icon="bank" color="#1B6CB0" />
        <View style={styles.flex}>
          <View style={styles.accounts}>
            <Text style={[styles.text, { color: c.text }]}>Tiền tài khoản</Text>
            <Icon name={showBanks ? 'chevron-up' : 'chevron-down'} color={c.muted} size={22} />
          </View>
          {!showBanks && banks.length > 0 && (
            <Text numberOfLines={1} style={{ fontSize: 14, color: c.muted }}>{banks.map((b) => b.name).join(', ')}</Text>
          )}
        </View>
        {amount(totalBalance(data) - balances[CASH])}
      </Press>
      {showBanks &&
        banks.map((b) => (
          <Press
            key={b.id}
            accessibilityRole="button"
            accessibilityHint="Xem các khoản của ví"
            onPress={() => setOpened(b.id)}
            style={styles.bank}
          >
            <Badge icon={b.limit ? 'credit-card' : walletIcon(b.id)} color="#1B6CB0" size={32} />
            <View style={styles.flex}>
              <Text style={[styles.text, { color: c.text }]}>{b.name}</Text>
              {!!b.limit && (
                <Text style={{ fontSize: 12, color: c.muted }}>Dùng được {shownVnd(data, Math.max(0, b.limit + balances[b.id]))}</Text>
              )}
              {b.excluded && <Text style={{ fontSize: 12, color: c.muted }}>Không tính vào tổng</Text>}
            </View>
            {amount(balances[b.id])}
          </Press>
        ))}
      {isNew && (
        <View style={styles.action}>
          <Button label="Nhập số tiền đang có" onPress={() => setEditing(true)} />
        </View>
      )}
      {editing && <WalletsSheet data={data} onClose={() => setEditing(false)} />}
      {wallet && <WalletSheet wallet={wallet} data={data} balance={balances[wallet.id]} onClose={() => setOpened(null)} />}
    </Card>
  );
}

/** Số dư và các khoản của một ví. */
function WalletSheet(props: { wallet: Bank; data: FinanceData; balance: number; onClose: () => void }) {
  const c = useColors();
  const { wallet, data, balance } = props;
  const [adjusting, setAdjusting] = useState(false);
  const [paying, setPaying] = useState(false);
  const [naming, setNaming] = useState(false);
  const { limit = 0 } = wallet;
  const owed = Math.max(0, -balance);
  const due = wallet.closeDay ? cardDues(data, toDateString(new Date())).find((x) => x.id === wallet.id) : undefined;
  const entries = searchEntries(data, '', { wallet: wallet.id });
  return (
    <Sheet title={wallet.name} onClose={props.onClose}>
      <Card>
        <Text style={[styles.hint, { color: c.muted }]}>{limit && owed ? 'Đang nợ thẻ' : 'Số dư'}</Text>
        <Text style={[styles.actual, { color: balance < 0 ? c.danger : c.text }]} adjustsFontSizeToFit numberOfLines={1}>
          {formatVnd(limit && owed ? owed : balance)}
        </Text>
        {limit > 0 && (
          <View style={styles.limit}>
            <Progress ratio={owed / limit} color={owed > limit * 0.8 ? c.danger : c.accent} />
            <Text style={{ fontSize: 14, color: owed > limit ? c.danger : c.muted }}>
              {owed > limit ? `Vượt hạn mức ${formatVnd(owed - limit)}` : `Còn dùng được ${formatVnd(limit + balance)}`} trong {formatVnd(limit)}
            </Text>
            {due && (
              <Text style={{ fontSize: 14, color: c.text }}>Kỳ này trả {formatVnd(due.owed)}, hạn {formatDate(due.date)}</Text>
            )}
          </View>
        )}
      </Card>
      {limit > 0 && owed > 0 && <Button icon="cash-check" label="Trả nợ thẻ" onPress={() => setPaying(true)} />}
      <Button soft icon="cash-edit" label="Chỉnh số dư" onPress={() => setAdjusting(true)} />
      {wallet.id !== CASH && <Button soft icon="pencil" label="Đổi tên" onPress={() => setNaming(true)} />}
      <SectionTitle title={entries.length > LIMIT ? `${LIMIT} khoản mới nhất` : 'Các khoản của ví'} />
      <Card>
        {entries.length === 0 && <Text style={[styles.empty, { color: c.muted }]}>Chưa có khoản nào.</Text>}
        {entries.slice(0, LIMIT).map((t, i) => (
          <View key={t.id}>
            {i > 0 && <Divider />}
            <EntryRow entry={t} data={data} />
          </View>
        ))}
      </Card>
      {paying && <EntrySheet data={data} payCard={{ id: wallet.id, owed: due?.owed ?? owed }} onClose={() => setPaying(false)} />}
      {naming && <NameSheet wallet={wallet} onClose={() => setNaming(false)} />}
      {adjusting && <BalanceSheet wallet={wallet} balance={balance} onClose={() => setAdjusting(false)} />}
    </Sheet>
  );
}

/** Đổi tên ví: gõ tên, hoặc chạm một ngân hàng có sẵn. */
function NameSheet({ wallet, onClose }: { wallet: Bank; onClose: () => void }) {
  const c = useColors();
  const { update } = useFinance();
  const [name, setName] = useState(wallet.name);
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    try {
      update((d) => setWallets(d, d.banks.map((b) => (b.id === wallet.id ? { ...b, name } : b)), d.openingBalances));
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Sheet title="Đổi tên" onClose={onClose} onSave={save}>
      <ErrorText>{error}</ErrorText>
      <Card>
        <TextInput
          style={[styles.nameInput, { color: c.text }]}
          accessibilityLabel="Tên ví"
          placeholder="Tên ngân hàng, thẻ hoặc quỹ"
          placeholderTextColor={c.muted}
          value={name}
          onChangeText={setName}
          maxLength={30}
        />
      </Card>
      <SectionTitle title="Chọn nhanh" />
      <View style={styles.banks}>
        {BANKS.map((bank) => (
          <Press
            key={bank}
            accessibilityRole="button"
            accessibilityState={{ selected: bank === name }}
            onPress={() => setName(bank)}
            style={[styles.chip, c.panel, bank === name && { borderColor: c.accent }]}
          >
            <Text style={{ fontSize: 16, color: bank === name ? c.accent : c.text }}>{bank}</Text>
          </Press>
        ))}
      </View>
    </Sheet>
  );
}

function BalanceSheet({ wallet, balance, onClose }: { wallet: Bank; balance: number; onClose: () => void }) {
  const c = useColors();
  const { update } = useFinance();
  const [actual, setActual] = useState(wallet.limit ? Math.max(-balance, 0) : Math.max(balance, 0));
  const label = wallet.limit ? 'Số tiền đang nợ thật' : 'Số tiền thật đang có';
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    try {
      update((d) => adjustBalance(d, wallet.id, wallet.limit ? 0 - actual : actual, toDateString(new Date())));
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Sheet title={wallet.name} onClose={onClose} onSave={save}>
      <ErrorText>{error}</ErrorText>
      <Card>
        <Text style={[styles.hint, { color: c.muted }]}>{label}</Text>
        <View style={styles.row}>
          <MoneyInput
            label={label}
            style={[styles.actual, styles.flex, { color: c.text }]}
            value={actual}
            onChange={setActual}
            autoFocus
          />
          <Text style={[styles.actual, { color: c.text }]}>đ</Text>
        </View>
      </Card>
      <Text style={{ fontSize: 14, color: c.muted }}>
        App đang tính {wallet.limit ? `nợ ${formatVnd(-balance)}` : formatVnd(balance)}. Phần chênh lệch được ghi thành một khoản thu hoặc chi hôm nay.
      </Text>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  heading: { fontSize: 16, fontWeight: '700' },
  wallet: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 6 },
  bank: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingVertical: 4, paddingLeft: 20 },
  accounts: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  text: { fontSize: 16, fontWeight: '600', flexShrink: 1 },
  name: { flex: 1, fontSize: 16, fontWeight: '600' },
  amount: { fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
  nameInput: { fontSize: 18, fontWeight: '600', minHeight: 52 },
  banks: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, borderRadius: 22, paddingHorizontal: 14, justifyContent: 'center' },
  hint: { fontSize: 14, marginTop: 8 },
  actual: { fontSize: 34, fontWeight: '700', minHeight: 52 },
  limit: { gap: 8, paddingBottom: 12 },
  empty: { fontSize: 14, paddingVertical: 16, textAlign: 'center' },
  action: { paddingVertical: 10 },
});
