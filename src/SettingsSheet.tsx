import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { lookOf } from './finance/category-look';
import { CategoryEditor } from './finance/CategoryEditor';
import { useFinance } from './finance/FinanceContext';
import { ACCENTS, useAccent, type Accent } from './theme';
import { Badge, Card, Divider, Icon, SectionTitle, Sheet, TextButton } from './ui';

/** Tuỳ chỉnh màu chủ đạo của app và biểu tượng, màu của từng khoản nhỏ. */
export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const { accent, setAccent, colors: c } = useAccent();
  const { data } = useFinance();
  const [editing, setEditing] = useState<string | null>(null); // id khoản nhỏ, hoặc 'new'
  const stop = () => setEditing(null);

  return (
    <Sheet title="Tuỳ chỉnh" closeLabel="Xong" onClose={onClose}>
      <View>
        <SectionTitle title="Màu chủ đạo" />
        <Card>
          <View accessibilityRole="radiogroup" style={styles.accents}>
            {(Object.keys(ACCENTS) as Accent[]).map((key) => (
              <Pressable
                key={key}
                accessibilityRole="radio"
                accessibilityState={{ checked: key === accent }}
                onPress={() => setAccent(key)}
                style={styles.accent}
              >
                <View style={[styles.dot, { backgroundColor: ACCENTS[key][c.dark ? 'dark' : 'light'] }]}>
                  {key === accent && <Icon name="check" color={c.onAccent} />}
                </View>
                <Text style={[styles.accentName, { color: c.text, fontWeight: key === accent ? '700' : '400' }]}>
                  {ACCENTS[key].name}
                </Text>
              </Pressable>
            ))}
          </View>
        </Card>
      </View>
      <View>
        <SectionTitle
          title="Khoản nhỏ"
          right={!editing && <TextButton label="Thêm khoản" onPress={() => setEditing('new')} />}
        />
        <View style={styles.list}>
          {editing === 'new' && <CategoryEditor onSaved={stop} onCancel={stop} />}
          <Card>
            {data?.categories.map((category, i) => (
              <View key={category.id}>
                {i > 0 && <Divider />}
                {editing === category.id ? (
                  <View style={styles.editor}>
                    <CategoryEditor category={category} onSaved={stop} onCancel={stop} />
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityHint="Sửa khoản nhỏ"
                    disabled={editing !== null} // Đang sửa dở thì phải Lưu hoặc Huỷ trước, để không mất phần đang nhập.
                    onPress={() => setEditing(category.id)}
                    style={styles.row}
                  >
                    <Badge {...lookOf(category)} size={36} />
                    <Text style={[styles.name, { color: c.text }]}>{category.name}</Text>
                    <Icon name="chevron-right" color={c.muted} />
                  </Pressable>
                )}
              </View>
            ))}
          </Card>
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  accents: { flexDirection: 'row', paddingVertical: 12 },
  accent: { flex: 1, alignItems: 'center', gap: 6 },
  accentName: { fontSize: 12, textAlign: 'center' },
  dot: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  list: { gap: 12 },
  editor: { marginHorizontal: -16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  name: { flex: 1, fontSize: 16, fontWeight: '500' },
});
