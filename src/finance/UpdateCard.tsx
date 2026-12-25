import { checkForUpdateAsync, createdAt, fetchUpdateAsync, isEnabled, reloadAsync, useUpdates } from 'expo-updates';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { useColors } from '../theme';
import { Button, Card } from '../ui';
import { formatDate, toDateString } from './model';

/** Tự tìm bản mới mà không cần đóng app: app chỉ tự tìm một lần lúc mở. */
export function UpdateCard() {
  const c = useColors();
  const { isUpdatePending } = useUpdates();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const check = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const found = (await checkForUpdateAsync()).isAvailable && (await fetchUpdateAsync()).isNew;
      if (!found) setMessage('Bạn đang dùng bản mới nhất.');
    } catch {
      setMessage('Chưa tìm được bản mới. Hãy kiểm tra mạng rồi thử lại.');
    }
    setBusy(false);
  };

  return (
    <Card>
      <View style={{ paddingVertical: 12, gap: 12 }}>
        <Text style={{ fontSize: 14, color: c.muted }}>
          {!isEnabled
            ? 'Chỉ app cài từ file APK hoặc IPA mới tự cập nhật được.'
            : isUpdatePending
              ? 'Đã tải xong bản mới.'
              : createdAt ? `Bản đang dùng: ${formatDate(toDateString(createdAt))}` : 'Bấm nút để tìm bản mới.'}
        </Text>
        {isUpdatePending ? (
          <Button label="Cập nhật ngay" onPress={() => reloadAsync()} />
        ) : (
          isEnabled && <Button soft icon="refresh" label={busy ? 'Đang tìm' : 'Tìm bản mới'} onPress={check} disabled={busy} />
        )}
        {message && !isUpdatePending && (
          <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: c.text }}>{message}</Text>
        )}
      </View>
    </Card>
  );
}
