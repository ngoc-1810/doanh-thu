import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { tap, useDuration } from '../motion';
import { useColors } from '../theme';
import { Card, Icon, Toggle } from '../ui';
import { useFinance } from './FinanceContext';
import { HOME_NAME, homeItems, moveHome, toggleHome, type HomeId } from './home';
import type { FinanceData } from './model';

const ROW = 56;
const IDS = Object.keys(HOME_NAME) as HomeId[];

/** Chọn mục nào hiện ở Trang chủ, kéo nút ba gạch để đổi thứ tự. */
export function HomeSettings({ data }: { data: FinanceData }) {
  const items = homeItems(data);
  const saved = items.map((x) => x.id).join();
  const order = useSharedValue(items.map((x) => x.id));
  useEffect(() => order.set(saved.split(',') as HomeId[]), [saved, order]);
  return (
    <Card>
      {/* Các dòng đứng yên trong cây, chỉ đổi chỗ bằng cách dời, nên thả tay ra không bị nháy. */}
      <View style={{ height: IDS.length * ROW }}>
        {IDS.map((id) => {
          const index = items.findIndex((x) => x.id === id);
          return <HomeRow key={id} id={id} index={index} hidden={!!items[index].hidden} order={order} />;
        })}
      </View>
    </Card>
  );
}

function HomeRow({ id, index, hidden, order }: { id: HomeId; index: number; hidden: boolean; order: SharedValue<HomeId[]> }) {
  const c = useColors();
  const { update } = useFinance();
  const slide = { duration: useDuration(200) };
  const start = useSharedValue(0);
  const drag = useSharedValue<number | null>(null); // đang kéo thì là chỗ của dòng
  const save = (to: number) => update((d) => moveHome(d, id, to));

  const swipe = usePanGesture({
    minDistance: 0, // nhận ngay, trước khi trang kịp cuộn
    onActivate: () => {
      'worklet';
      start.set(order.get().indexOf(id) * ROW);
      drag.set(start.get());
      runOnJS(tap)();
    },
    onUpdate: (e) => {
      'worklet';
      const y = Math.max(0, Math.min((IDS.length - 1) * ROW, start.get() + e.translationY));
      drag.set(y);
      const to = Math.round(y / ROW);
      if (order.get().indexOf(id) === to) return;
      const next = order.get().filter((x) => x !== id);
      next.splice(to, 0, id);
      order.set(next);
      runOnJS(tap)();
    },
    onDeactivate: () => {
      'worklet';
      drag.set(null);
      runOnJS(save)(order.get().indexOf(id));
    },
  });
  const place = useAnimatedStyle(() => {
    const y = drag.get();
    return {
      transform: [{ translateY: y ?? withTiming(order.get().indexOf(id) * ROW, slide) }, { scale: withTiming(y === null ? 1 : 1.03, slide) }],
      zIndex: y === null ? 0 : 1,
    };
  });

  return (
    <Animated.View style={[styles.row, { backgroundColor: c.card }, place]}>
      <GestureDetector gesture={swipe}>
        <View
          accessible accessibilityRole="adjustable" accessibilityLabel={`Kéo ${HOME_NAME[id]}`}
          accessibilityValue={{ text: `Thứ ${index + 1} trên ${IDS.length}` }}
          accessibilityActions={[{ name: 'increment', label: 'Đưa lên' }, { name: 'decrement', label: 'Đưa xuống' }]}
          onAccessibilityAction={(e) => save(e.nativeEvent.actionName === 'increment' ? index - 1 : index + 1)}
          style={styles.handle}
        >
          <Icon name="menu" color={c.muted} />
        </View>
      </GestureDetector>
      <Text style={[styles.name, { color: hidden ? c.muted : c.text }]}>{HOME_NAME[id]}</Text>
      <Toggle accessibilityLabel={`Hiện ${HOME_NAME[id]}`} value={!hidden} onValueChange={() => update((d) => toggleHome(d, id))} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { position: 'absolute', left: 0, right: 0, height: ROW, flexDirection: 'row', alignItems: 'center', borderRadius: 14 },
  handle: { width: 48, height: ROW, marginLeft: -8, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1, minWidth: 0, fontSize: 16 },
});
