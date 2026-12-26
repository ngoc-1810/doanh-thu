import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, TextInput, View } from 'react-native';

import { useColors } from '../theme';
import { Badge, Divider, ErrorText, IconButton, Row } from '../ui';
import { currentPlace } from './place';
import { mapUrls } from './trip';

type Props = { place: string; onPlace: (text: string) => void; people: string; onPeople: (text: string) => void };

/** Địa điểm và người đi cùng của một khoản. Gọn trong một dòng, chạm mới mở ra. */
export function PlaceRow({ place, onPlace, people, onPeople }: Props) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const turn = useRef(0); // đổi khi người dùng tự gõ hoặc sang khoản khác, để vị trí tìm xong muộn không ghi đè
  useEffect(() => () => void turn.current++, []);
  const locate = async () => {
    const mine = ++turn.current;
    setError(null);
    setFinding(true);
    try {
      const found = await currentPlace();
      if (mine === turn.current) onPlace(found);
    } catch (e) {
      if (mine === turn.current) setError((e as Error).message);
    }
    setFinding(false);
  };
  const input = [styles.input, { color: c.text }];
  return (
    <>
      <Row
        label="Ở đâu, với ai"
        icon="map-marker"
        color="#A8442A"
        value={open ? undefined : [place, people].filter((x) => x.trim()).join(' · ') || 'Không'}
        expanded={open}
        onPress={() => setOpen(!open)}
      />
      {open && (
        <View style={styles.box}>
          <View style={styles.row}>
            <TextInput
              style={input} accessibilityLabel="Địa điểm" placeholder="Địa điểm" placeholderTextColor={c.muted}
              value={place}
              onChangeText={(text) => {
                turn.current++;
                onPlace(text);
                setError(null);
              }} maxLength={100}
            />
            {finding ? <ActivityIndicator accessibilityLabel="Đang lấy vị trí" style={styles.wait} /> : <IconButton icon="crosshairs-gps" label="Lấy vị trí hiện tại" onPress={() => void locate()} />}
            {!!place.trim() && (
              <IconButton
                icon="map-outline" label="Mở bản đồ"
                onPress={() => Linking.openURL(mapUrls({ name: '', place }, '', '').google).catch(() => setError('Không mở được bản đồ.'))}
              />
            )}
          </View>
          <ErrorText>{error}</ErrorText>
          <Divider />
          <View style={styles.row}>
            <Badge icon="account-group" color="#6A4BB0" size={36} />
            <TextInput
              style={input} accessibilityLabel="Đi với ai" placeholder="Đi với ai, ví dụ Nam, Lan" placeholderTextColor={c.muted}
              value={people} onChangeText={onPeople} maxLength={60}
            />
          </View>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  box: { paddingBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  input: { flex: 1, minWidth: 0, fontSize: 16, minHeight: 44 },
  wait: { width: 44 },
});
