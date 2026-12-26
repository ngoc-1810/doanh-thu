import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useAccount } from '../account/AccountContext';
import { Press } from '../motion';
import { useColors } from '../theme';
import { Badge, IconButton, Sheet, TextButton } from '../ui';

type Props = { photos: string[]; busy: boolean; onAdd: (from: 'camera' | 'library') => void; onRemove: (id: string) => void };

/** Ảnh hoá đơn của một khoản: chụp, chọn từ thư viện, chạm ảnh để xem lớn. Hoá đơn dài thì có nhiều ảnh. */
export function PhotoRow({ photos, busy, onAdd, onRemove }: Props) {
  const c = useColors();
  return (
    <View>
      <View style={styles.row}>
        <Badge icon="receipt-text-outline" color="#6A4BB0" size={36} />
        <Text style={[styles.flex, { fontSize: 16, color: c.text }]}>Ảnh hoá đơn</Text>
        {busy && <ActivityIndicator accessibilityLabel="Đang đọc ảnh" />}
        <IconButton icon="camera" label={photos.length ? 'Chụp phần tiếp theo' : 'Chụp hoá đơn'} disabled={busy} onPress={() => onAdd('camera')} />
        <IconButton icon="image" label="Chọn ảnh từ thư viện" disabled={busy} onPress={() => onAdd('library')} />
      </View>
      {photos.map((id) => <Photo key={id} id={id} onRemove={() => onRemove(id)} />)}
    </View>
  );
}

export function Photo({ id, removeLabel = 'Bỏ ảnh', onRemove }: { id: string; removeLabel?: string; onRemove: () => void }) {
  const c = useColors();
  const { height } = useWindowDimensions();
  const { loadPhoto } = useAccount();
  const [uri, setUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let live = true;
    loadPhoto(id)
      .then((base64) => live && (base64 ? setUri(`data:image/jpeg;base64,${base64}`) : setFailed(true)))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mỗi ảnh chỉ tải một lần
  }, [id]);
  return (
    <View style={styles.photo}>
      {uri ? (
        <Press accessibilityRole="button" accessibilityLabel="Xem ảnh hoá đơn" onPress={() => setOpen(true)}>
          <Image source={{ uri }} style={[styles.thumb, { backgroundColor: c.field }]} />
        </Press>
      ) : failed ? (
        <Text style={[styles.flex, { fontSize: 14, color: c.muted }]}>
          Ảnh chưa có trên máy này. Hãy đăng nhập đúng tài khoản và mở mạng.
        </Text>
      ) : (
        <ActivityIndicator />
      )}
      <TextButton danger label={removeLabel} onPress={onRemove} />
      {open && (
        <Sheet title="Ảnh hoá đơn" closeLabel="Đóng" onClose={() => setOpen(false)}>
          <ScrollView maximumZoomScale={5} centerContent style={{ height: height * 0.75 }}>
            <Image source={{ uri: uri! }} accessibilityLabel="Ảnh hoá đơn" resizeMode="contain" style={{ width: '100%', height: height * 0.75 }} />
          </ScrollView>
        </Sheet>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  photo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingBottom: 12 },
  thumb: { width: 96, height: 96, borderRadius: 12 },
});
