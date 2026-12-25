import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { useColors } from '../theme';
import { Card, Divider, Sheet } from '../ui';
import { EntryRow } from './EntryRow';
import { searchEntries, type FinanceData } from './model';

const LIMIT = 100;

export function SearchSheet({ data, onClose }: { data: FinanceData; onClose: () => void }) {
  const c = useColors();
  const [query, setQuery] = useState('');
  const found = searchEntries(data, query);
  const message = !query.trim()
    ? 'Gõ tên khoản, ví, ghi chú, ngày hoặc số tiền.'
    : found.length === 0
      ? 'Không tìm thấy khoản nào.'
      : `Tìm thấy ${found.length} khoản.${found.length > LIMIT ? ` Đang hiện ${LIMIT} khoản mới nhất.` : ''}`;

  return (
    <Sheet title="Tìm khoản đã ghi" closeLabel="Đóng" onClose={onClose}>
      <TextInput
        style={{
          minHeight: 48, borderRadius: 10, paddingHorizontal: 14, fontSize: 17,
          backgroundColor: c.card, color: c.text,
        }}
        accessibilityLabel="Tìm khoản đã ghi"
        placeholder="Ví dụ: sữa, 50.000, 25/12"
        placeholderTextColor={c.muted}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        autoFocus
      />
      <Text accessibilityLiveRegion="polite" style={{ fontSize: 15, color: c.muted }}>
        {message}
      </Text>
      {found.length > 0 && (
        <Card>
          {found.slice(0, LIMIT).map((t, i) => (
            <View key={t.id}>
              {i > 0 && <Divider />}
              <EntryRow entry={t} data={data} />
            </View>
          ))}
        </Card>
      )}
    </Sheet>
  );
}
