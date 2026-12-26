import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { CATEGORY_COLORS } from '../finance/category-look';
import { shortVnd } from '../finance/model';
import { BOUNCE, useDuration } from '../motion';
import { useColors } from '../theme';

const SIZE = 148;
const RING = 24;
const GAP = 2; // độ, khe hở giữa hai phần
const LIMIT = 5;
const REST = '#8A929C';

export type Slice = { name: string; amount: number; color: string };

/** Giữ 5 phần lớn nhất, gộp phần còn lại vào "Còn lại"; hai phần không trùng màu để đọc được chú thích. */
export function slicesOf(items: Slice[]): Slice[] {
  const used = new Set<string>();
  const shown = items.slice(0, items.length === LIMIT + 1 ? LIMIT + 1 : LIMIT).map((x) => {
    const color = used.has(x.color) ? (Object.keys(CATEGORY_COLORS).find((k) => !used.has(k)) ?? REST) : x.color;
    used.add(color);
    return { ...x, color };
  });
  const rest = items.slice(shown.length).reduce((sum, x) => sum + x.amount, 0);
  return rest > 0 ? [...shown, { name: 'Còn lại', amount: rest, color: REST }] : shown;
}

/** Biểu đồ vòng kèm chú thích. Vẽ bằng nửa hình tròn xoay, vì app không có thư viện vẽ và không được thêm. */
export function Donut({ title, items }: { title: string; items: Slice[] }) {
  const c = useColors();
  const duration = useDuration(700);
  const slices = slicesOf(items);
  const total = slices.reduce((sum, x) => sum + x.amount, 0);
  let turned = 0;
  const arcs = slices.flatMap((x) => {
    const angle = (x.amount / total) * 360;
    const from = turned;
    turned += angle;
    const seen = Math.max(1, angle - (slices.length > 1 ? GAP : 0));
    // Nửa hình tròn chỉ vẽ được tới 180 độ, phần lớn hơn thì ghép hai cung.
    return seen > 180
      ? [{ from, angle: 180, color: x.color }, { from: from + 180 - 0.5, angle: seen - 180 + 0.5, color: x.color }]
      : [{ from, angle: seen, color: x.color }];
  });
  return (
    <View style={styles.box}>
      <Animated.View
        accessible={false}
        aria-hidden
        style={[
          styles.circle,
          {
            animationName: { from: { opacity: 0, transform: [{ rotate: '-60deg' }, { scale: 0.85 }] } },
            animationDuration: duration, animationTimingFunction: BOUNCE,
          },
        ]}
      >
        {arcs.map((a) => (
          <View key={a.from} style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${a.from}deg` }] }]}>
            <View style={styles.half}>
              <View style={[styles.full, { transform: [{ rotate: `${a.angle}deg` }] }]}>
                <View style={[styles.color, { backgroundColor: a.color }]} />
              </View>
            </View>
          </View>
        ))}
        <View style={[styles.hole, { backgroundColor: c.card }]} />
      </Animated.View>
      <View style={styles.center} pointerEvents="none">
        <Text style={{ fontSize: 12, color: c.muted }}>{title}</Text>
        <Text style={{ fontSize: 18, fontWeight: '700', color: c.text }}>{shortVnd(total)}</Text>
      </View>
      <View style={styles.legend}>
        {slices.map((x) => (
          <View key={x.name} style={styles.item}>
            <View style={[styles.dot, { backgroundColor: x.color }]} />
            <Text numberOfLines={1} style={{ flex: 1, fontSize: 14, color: c.text }}>{x.name}</Text>
            <Text style={{ fontSize: 14, fontWeight: '600', color: c.text }}>{Math.round((x.amount / total) * 100)}%</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 20, paddingVertical: 16 },
  circle: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, boxShadow: '0 8px 20px rgba(16, 32, 56, 0.2)' },
  half: { position: 'absolute', left: SIZE / 2, top: 0, width: SIZE / 2, height: SIZE, overflow: 'hidden' },
  full: { position: 'absolute', left: -SIZE / 2, top: 0, width: SIZE, height: SIZE },
  color: {
    width: SIZE / 2, height: SIZE, borderTopLeftRadius: SIZE / 2, borderBottomLeftRadius: SIZE / 2,
  },
  hole: {
    position: 'absolute', left: RING, top: RING, width: SIZE - 2 * RING, height: SIZE - 2 * RING, borderRadius: SIZE / 2 - RING, boxShadow: '0 2px 10px rgba(16, 32, 56, 0.25)',
  },
  center: { position: 'absolute', left: 0, width: SIZE, alignItems: 'center' },
  legend: { flex: 1, minWidth: 0, gap: 6 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
