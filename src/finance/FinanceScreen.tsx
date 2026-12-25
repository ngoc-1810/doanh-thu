import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { SettingsSheet } from '../SettingsSheet';
import { periodOf } from '../summary/period';
import { summarize } from '../summary/summary';
import { useColors } from '../theme';
import {
  Badge, Button, Card, Divider, ErrorText, Fab, FAB_SPACE, Icon, IconButton, Screen, SectionTitle,
  TextButton, type IconName,
} from '../ui';
import { lookOf } from './category-look';
import { EntrySheet, walletIcon, type EntryKind } from './EntrySheet';
import { useFinance } from './FinanceContext';
import {
  CASH, entriesOf, formatVnd, removeEntry, toDateString, totalBalance, walletBalances, walletsOf,
  type FinanceData, type Transaction, type Transfer, type WalletId,
} from './model';
import { WalletsSheet } from './WalletsSheet';

export function FinanceScreen() {
  const c = useColors();
  const { data, error } = useFinance();
  const [sheet, setSheet] = useState<EntryKind | 'wallets' | 'settings' | null>(null);
  const close = () => setSheet(null);

  if (!data) {
    return (
      <Screen>
        <View style={styles.center}>
          {error ? <ErrorText>{error}</ErrorText> : <ActivityIndicator />}
        </View>
      </Screen>
    );
  }

  const total = totalBalance(data);
  const entries = entriesOf(data);

  return (
    <Screen>
      <FlatList
        data={entries}
        keyExtractor={(t) => t.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <>
            <View style={styles.row}>
              <View style={styles.flex}>
                <Text
                  style={[styles.total, { color: total < 0 ? c.danger : c.text }]}
                  adjustsFontSizeToFit
                  numberOfLines={1}
                >
                  {formatVnd(total)}
                </Text>
                <Text style={{ fontSize: 15, color: c.muted }}>Tổng tiền hiện có</Text>
              </View>
              <IconButton icon="palette" label="Tuỳ chỉnh" onPress={() => setSheet('settings')} />
            </View>
            <View style={styles.gap}>
              <ErrorText>{error}</ErrorText>
            </View>
            <Wallets
              data={data}
              total={total}
              onEdit={() => setSheet('wallets')}
              onTransfer={() => setSheet('transfer')}
            />
            <ThisMonth data={data} />
            <SectionTitle
              title="Đã ghi"
              right={
                entries.length > 0 && (
                  <Text style={{ fontSize: 14, color: c.muted }}>Chạm vào khoản để xoá</Text>
                )
              }
            />
            {entries.length === 0 && (
              <Card>
                <Text style={[styles.empty, { color: c.muted }]}>
                  Chưa có khoản nào. Bấm Ghi khoản để bắt đầu.
                </Text>
              </Card>
            )}
          </>
        }
        renderItem={({ item, index }) => (
          <View
            style={[
              styles.entry,
              { backgroundColor: c.card },
              index === 0 && styles.first,
              index === entries.length - 1 && styles.last,
            ]}
          >
            {index > 0 && <Divider />}
            <EntryRow entry={item} data={data} />
          </View>
        )}
      />
      <Fab label="Ghi khoản" onPress={() => setSheet('expense')} />
      {sheet === 'wallets' && <WalletsSheet data={data} onClose={close} />}
      {sheet === 'settings' && <SettingsSheet onClose={close} />}
      {(sheet === 'expense' || sheet === 'transfer') && (
        <EntrySheet data={data} initialKind={sheet} onClose={close} />
      )}
    </Screen>
  );
}

function Wallets(props: {
  data: FinanceData; total: number; onEdit: () => void; onTransfer: () => void;
}) {
  const { data, total } = props;
  const c = useColors();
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
        <TextButton label="Sửa, thêm ví" onPress={props.onEdit} />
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
        {amount(total - balances[CASH])}
      </Pressable>
      {showBanks &&
        data.banks.map((b) => (
          <View key={b.id} style={styles.bank}>
            <Badge icon={walletIcon(b.id)} color="#1B6CB0" size={32} />
            <Text style={[styles.name, { color: c.text }]}>{b.name}</Text>
            {amount(balances[b.id])}
          </View>
        ))}
      <View style={styles.action}>
        {isNew ? (
          <Button label="Nhập số tiền đang có" onPress={props.onEdit} />
        ) : (
          <Button soft icon="swap-horizontal" label="Chuyển tiền giữa các ví" onPress={props.onTransfer} />
        )}
      </View>
    </Card>
  );
}

function ThisMonth({ data }: { data: FinanceData }) {
  const c = useColors();
  const month = summarize(data.transactions, periodOf('month', new Date()));
  const figure = (label: string, value: number, color: string) => (
    <View style={[styles.flex, { alignItems: 'center' }]}>
      <Text style={{ fontSize: 14, color: c.muted }}>{label}</Text>
      <Text style={[styles.figure, { color }]} adjustsFontSizeToFit numberOfLines={1}>
        {formatVnd(value)}
      </Text>
    </View>
  );
  return (
    <>
      <SectionTitle
        title="Tháng này"
        right={
          <TextButton
            label="Xem tổng kết"
            onPress={() =>
              router.navigate({
                pathname: '/tong-ket',
                params: { kind: 'month', date: toDateString(new Date()) },
              })
            }
          />
        }
      />
      <Card>
        <View style={styles.month}>
          {figure('Tổng chi', month.expense, c.danger)}
          <View style={{ width: 1, backgroundColor: c.line }} />
          {figure('Tổng thu', month.income, c.income)}
        </View>
      </Card>
    </>
  );
}

function EntryRow({ entry: t, data }: { entry: Transaction | Transfer; data: FinanceData }) {
  const c = useColors();
  const { update } = useFinance();
  const [confirming, setConfirming] = useState(false);
  const walletName = (id: WalletId) => walletsOf(data).find((w) => w.id === id)?.name;

  let title = 'Chuyển tiền';
  let sign = '';
  let color = c.text;
  let look: { icon: IconName; color: string } = { icon: 'swap-horizontal', color: '#4F6470' };
  let wallet: string | undefined;
  if ('from' in t) {
    wallet = `${walletName(t.from)} → ${walletName(t.to)}`;
  } else if (t.kind === 'income') {
    wallet = walletName(t.wallet);
    title = 'Khoản thu';
    sign = '+';
    color = c.income;
    look = { icon: 'cash-plus', color: '#1E7A3C' };
  } else {
    const category = data.categories.find((x) => x.id === t.categoryId);
    wallet = walletName(t.wallet);
    title = category?.name ?? 'Khoản chi';
    sign = '-';
    color = c.danger;
    look = lookOf(category);
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Mở lựa chọn xoá"
        accessibilityState={{ expanded: confirming }}
        onPress={() => setConfirming(!confirming)}
        style={styles.wallet}
      >
        <Badge {...look} />
        <View style={styles.flex}>
          <Text style={[styles.text, { color: c.text }]}>{title}</Text>
          <Text style={{ fontSize: 13, color: c.muted }}>
            {[t.date.split('-').reverse().join('/'), wallet, t.note].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <Text style={[styles.amount, { color }]}>
          {sign}
          {formatVnd(t.amount)}
        </Text>
      </Pressable>
      {confirming && (
        <View style={styles.row}>
          <Text style={[styles.flex, { fontSize: 15, color: c.text }]}>Xoá hẳn khoản này?</Text>
          <TextButton danger label="Xoá hẳn" onPress={() => update((d) => removeEntry(d, t.id))} />
          <TextButton label="Giữ lại" onPress={() => setConfirming(false)} />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: FAB_SPACE },
  gap: { paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  total: { fontSize: 36, fontWeight: '700' },
  heading: { fontSize: 17, fontWeight: '700' },
  wallet: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 6 },
  bank: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingLeft: 20 },
  accounts: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  text: { fontSize: 16, fontWeight: '600', flexShrink: 1 },
  name: { flex: 1, fontSize: 16, fontWeight: '600' },
  amount: { fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
  action: { paddingVertical: 10 },
  month: { flexDirection: 'row', gap: 8, paddingVertical: 8 },
  figure: { fontSize: 19, fontWeight: '700' },
  empty: { fontSize: 15, paddingVertical: 16, textAlign: 'center' },
  entry: { paddingHorizontal: 16 },
  first: { borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingTop: 4 },
  last: { borderBottomLeftRadius: 16, borderBottomRightRadius: 16, paddingBottom: 4 },
});
