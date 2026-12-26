import { useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { useColors } from '../theme';
import { ErrorText, Segmented, TextButton } from '../ui';
import { fetchRate, parseDecimal, toVnd } from './currency';
import type { FinanceData } from './model';

const CODES = ['USD', 'EUR', 'JPY', 'KRW', 'THB', 'CNY'].map((value) => ({ value, label: value }));

/** `text` là số ngoại tệ như người dùng gõ, để đưa vào ghi chú. */
export type Foreign = { code: string; text: string; rate: number; vnd: number };

/** Nhập số tiền bằng ngoại tệ, đổi ra đồng theo tỷ giá tự nhập hoặc lấy trên mạng. Tỷ giá lần trước được điền sẵn. */
export function ForeignMoney({ rates = {}, onChange }: { rates: FinanceData['rates']; onChange: (money: Foreign) => void }) {
  const c = useColors();
  const saved = (code: string) => (rates[code] ? String(rates[code]).replace('.', ',') : '');
  const [money, setMoney] = useState({ code: 'USD', text: '', rate: saved('USD') });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const latest = useRef(money);
  const edit = (change: Partial<typeof money>) => {
    const next = { ...latest.current, ...change };
    latest.current = next;
    setMoney(next);
    const rate = parseDecimal(next.rate);
    onChange({ code: next.code, text: next.text.trim(), rate, vnd: toVnd(parseDecimal(next.text), rate) });
  };
  const getRate = async () => {
    setError(null);
    setBusy(true);
    try {
      const rate = await fetchRate(money.code);
      if (latest.current.code === money.code) edit({ rate: String(rate).replace('.', ',') }); // đã đổi sang tiền khác thì bỏ
    } catch {
      setError('Chưa lấy được tỷ giá. Hãy kiểm tra mạng hoặc tự nhập.');
    }
    setBusy(false);
  };
  const row = (label: string, value: string, unit: string, change: (text: string) => void) => (
    <View style={styles.row}>
      <Text style={[styles.flex, { color: c.text }]}>{label}</Text>
      <TextInput
        style={[styles.input, { color: c.text, backgroundColor: c.field }]}
        accessibilityLabel={label}
        keyboardType="decimal-pad"
        placeholder="0"
        placeholderTextColor={c.muted}
        value={value}
        onChangeText={change}
        maxLength={12}
      />
      <Text style={[styles.unit, { color: c.muted }]}>{unit}</Text>
    </View>
  );
  return (
    <View style={styles.list}>
      <Segmented options={CODES} value={money.code} onChange={(code) => edit({ code, rate: saved(code) })} />
      {row('Số ngoại tệ', money.text, money.code, (text) => edit({ text }))}
      {row(`1 ${money.code} bằng`, money.rate, 'đ', (rate) => edit({ rate }))}
      <View style={styles.row}>
        <Text style={[styles.flex, { fontSize: 12, color: c.muted }]}>Nguồn: exchangerate-api.com</Text>
        <TextButton label={busy ? 'Đang lấy…' : 'Lấy tỷ giá hôm nay'} disabled={busy} onPress={getRate} />
      </View>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8, paddingBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1, minWidth: 0, fontSize: 16 },
  input: { width: 120, minHeight: 44, borderRadius: 14, paddingHorizontal: 12, fontSize: 16, textAlign: 'right' },
  unit: { fontSize: 14, width: 34 },
});
