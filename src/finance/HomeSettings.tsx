import { StyleSheet, Switch, Text, View } from 'react-native';

import { useColors } from '../theme';
import { Card, Divider, IconButton } from '../ui';
import { useFinance } from './FinanceContext';
import { HOME_NAME, homeItems, moveHomeUp, toggleHome } from './home';
import type { FinanceData } from './model';

/** Chọn mục nào hiện ở Trang chủ và mục nào đứng trước. */
export function HomeSettings({ data }: { data: FinanceData }) {
  const c = useColors();
  const { update } = useFinance();
  return (
    <Card>
      {homeItems(data).map(({ id, hidden }, i) => (
        <View key={id}>
          {i > 0 && <Divider />}
          <View style={styles.row}>
            <Text style={[styles.name, { color: hidden ? c.muted : c.text }]}>{HOME_NAME[id]}</Text>
            <IconButton
              icon="arrow-up" label={`Đưa ${HOME_NAME[id]} lên trên`} disabled={i === 0}
              onPress={() => update((d) => moveHomeUp(d, id))}
            />
            <Switch
              accessibilityLabel={`Hiện ${HOME_NAME[id]}`} value={!hidden}
              onValueChange={() => update((d) => toggleHome(d, id))} trackColor={{ true: c.accent }}
            />
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  name: { flex: 1, minWidth: 0, fontSize: 16 },
});
