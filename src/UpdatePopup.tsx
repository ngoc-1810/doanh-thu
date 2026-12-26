import { checkForUpdateAsync, fetchUpdateAsync, isEnabled, reloadAsync, useUpdates } from 'expo-updates';
import { useEffect, useState } from 'react';
import { AppState, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { useFinance } from './finance/FinanceContext';
import { usePop } from './motion';
import { useColors } from './theme';
import { Button, Hero, Icon } from './ui';

/** Lời kể nằm trong bản vừa tải, xem app.config.js. Bản không có thì chỉ hiện lời mời cập nhật. */
function notesOf(manifest: object | undefined): string[] {
  const notes = (manifest as { extra?: { expoClient?: { extra?: { notes?: unknown } } } })?.extra?.expoClient?.extra?.notes;
  return Array.isArray(notes) ? notes.filter((x) => typeof x === 'string') : [];
}

/**
 * Tải xong bản mới thì bắt cập nhật. App tự tìm lúc mở; app nằm nền rồi mở lại thì tìm thêm ở đây.
 * Không dùng Modal: lớp này nằm dưới các trang đang mở, nên đang gõ dở thì đóng trang xong mới thấy, không mất chữ.
 */
export function UpdatePopup() {
  const c = useColors();
  const pop = usePop();
  const { flush } = useFinance();
  const { isUpdatePending, downloadedUpdate } = useUpdates();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!isEnabled) return;
    const app = AppState.addEventListener('change', async (state) => {
      if (state !== 'active') return;
      try {
        if ((await checkForUpdateAsync()).isAvailable) await fetchUpdateAsync();
      } catch {
        // Mất mạng thì lần mở sau tìm lại.
      }
    });
    return () => app.remove();
  }, []);

  const start = async () => {
    setBusy(true);
    try {
      await flush();
      await reloadAsync();
    } catch {
      setFailed(true); // không để người dùng kẹt ở đây; tắt hẳn app rồi mở lại cũng là bản mới
    }
  };

  if (!isUpdatePending || failed) return null;
  const notes = notesOf(downloadedUpdate?.manifest);
  return (
    <View accessibilityViewIsModal accessibilityRole="alert" style={styles.cover}>
      <Animated.View style={[styles.box, c.panel, pop]}>
        <Hero>
          <View style={styles.head}>
            <View style={styles.rocket}><Icon name="rocket-launch" color="#fff" size={34} /></View>
            <Text accessibilityRole="header" style={styles.title}>Đã có bản mới</Text>
            <Text style={styles.text}>Cập nhật để dùng tiếp, dữ liệu vẫn giữ nguyên.</Text>
          </View>
        </Hero>
        {notes.length > 0 && (
          <ScrollView style={styles.notes} contentContainerStyle={styles.list}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: c.text }}>Có gì mới</Text>
            {notes.map((note) => (
              <View key={note} style={styles.note}>
                <Icon name="check-circle" color={c.accent} size={20} />
                <Text style={[styles.line, { color: c.text }]}>{note}</Text>
              </View>
            ))}
          </ScrollView>
        )}
        <View style={styles.button}>
          <Button label={busy ? 'Đang cập nhật' : 'Cập nhật ngay'} onPress={start} disabled={busy} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0, 0, 0, 0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  box: { width: '100%', maxWidth: 380, maxHeight: '85%', borderRadius: 36, borderCurve: 'continuous', padding: 8 },
  head: { alignItems: 'center', gap: 6, paddingVertical: 18 },
  rocket: {
    width: 68, height: 68, borderRadius: 34, marginBottom: 6, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.4, color: '#fff' },
  text: { fontSize: 14, textAlign: 'center', color: '#fff' },
  notes: { flexGrow: 0, flexShrink: 1 },
  list: { paddingHorizontal: 12, paddingTop: 16, paddingBottom: 4, gap: 10 },
  note: { flexDirection: 'row', gap: 10 },
  line: { flex: 1, fontSize: 14, lineHeight: 20 },
  button: { padding: 8, paddingTop: 14 },
});
