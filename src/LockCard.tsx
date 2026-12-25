import { useState } from 'react';
import { Switch, Text, View } from 'react-native';

import { useLock } from './lock';
import { useColors } from './theme';
import { Card, ErrorText, SectionTitle } from './ui';

export function LockCard() {
  const c = useColors();
  const { enabled, setEnabled } = useLock();
  const [error, setError] = useState<string | null>(null);

  return (
    <View>
      <SectionTitle title="Bảo mật" />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: '600', color: c.text }}>Khóa app</Text>
            <Text style={{ fontSize: 13, color: c.muted }}>
              Hỏi Face ID, vân tay hoặc mật mã khi mở app, hoặc khi rời app quá 1 phút
            </Text>
          </View>
          <Switch
            accessibilityLabel="Khóa app"
            value={enabled}
            onValueChange={async (value) => setError(await setEnabled(value))}
            trackColor={{ true: c.accent }}
          />
        </View>
        <ErrorText>{error}</ErrorText>
      </Card>
    </View>
  );
}
