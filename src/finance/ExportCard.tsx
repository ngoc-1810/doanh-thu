import { useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { useAccount } from '../account/AccountContext';
import { hasAccounts } from '../account/config';

import { useColors } from '../theme';
import { Button, Card } from '../ui';
import { exportCsv } from './export';
import type { FinanceData } from './model';

export function ExportCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const { exportSheet, sheet } = useAccount();
  const [message, setMessage] = useState<string | null>(null);

  const run = async () => {
    setMessage(null);
    try {
      if (await exportCsv(data)) setMessage('Đã xuất file.');
    } catch {
      setMessage('Chưa xuất được file. Hãy thử lại.');
    }
  };

  return (
    <View>
      <Card>
        <View style={{ paddingVertical: 12, gap: 12 }}>
          <Text style={{ fontSize: 14, color: c.muted }}>
            Tạo file CSV gồm mọi khoản đã ghi, mở bằng Excel hoặc Google Sheets.
          </Text>
          <Button soft icon="file-export" label="Xuất file CSV" onPress={run} />
          {hasAccounts() && Platform.OS !== 'android' && (
            <Button
              soft icon="google-spreadsheet" label="Đưa lên Google Trang tính"
              onPress={() => {
                setMessage(null); // còn câu cũ thì che mất kết quả lần này
                exportSheet().catch(() => setMessage('Không mở được Google. Hãy thử lại.'));
              }}
            />
          )}
          {(message ?? sheet) && (
            <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: c.text }}>
              {message ?? sheet}
            </Text>
          )}
        </View>
      </Card>
    </View>
  );
}
