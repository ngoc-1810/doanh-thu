import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { useColors } from '../theme';
import { Button, Card, Divider, ErrorText, Sheet } from '../ui';
import { useFinance } from './FinanceContext';
import { CASH, newId, setWallets, type FinanceData } from './model';
import { MoneyInput } from './MoneyInput';

export function WalletsSheet({ data, onClose }: { data: FinanceData; onClose: () => void }) {
  const c = useColors();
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

  const balance = (id: string, label: string) => (
    <View style={styles.row}>
      <Text style={{ fontSize: 16, color: c.muted }}>Số dư ban đầu</Text>
      <MoneyInput
        label={label}
        style={[styles.money, { color: c.text }]}
        value={opening[id]}
        onChange={(value) => setOpening({ ...opening, [id]: value })}
      />
      <Text style={{ fontSize: 16, color: c.text }}>đ</Text>
    </View>
  );

  return (
    <Sheet title="Ví của tôi" closeLabel="Huỷ" onClose={onClose} onSave={save}>
      <Text style={{ fontSize: 15, color: c.muted }}>
        Số dư ban đầu là số tiền trong ví trước khoản đầu tiên bạn ghi cho ví đó.
      </Text>
      <ErrorText>{error}</ErrorText>
      <Card>
        <View style={styles.row}>
          <Text style={[styles.name, { color: c.text }]}>Tiền mặt</Text>
        </View>
        <Divider />
        {balance(CASH, 'Tiền mặt ban đầu')}
      </Card>
      {banks.map((b, i) => (
        <Card key={b.id}>
          <TextInput
            style={[styles.name, styles.input, { color: c.text }]}
            accessibilityLabel={`Tên ngân hàng ${i + 1}`}
            placeholder="Tên ngân hàng, ví dụ Vietcombank"
            placeholderTextColor={c.muted}
            value={b.name}
            onChangeText={(name) => setBanks(banks.map((x) => (x.id === b.id ? { ...x, name } : x)))}
            maxLength={30}
          />
          <Divider />
          {balance(b.id, `Số dư ban đầu ngân hàng ${i + 1}`)}
        </Card>
      ))}
      <Button
        soft
        icon="plus"
        label="Thêm ngân hàng"
        onPress={() => {
          const id = newId();
          setBanks([...banks, { id, name: '' }]);
          setOpening({ ...opening, [id]: 0 });
        }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 50 },
  name: { fontSize: 17, fontWeight: '600' },
  input: { minHeight: 50 },
  money: { flex: 1, minWidth: 0, minHeight: 50, fontSize: 17, fontWeight: '600', textAlign: 'right' },
});
