import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Press, useDuration } from './motion';
import { useColors } from './theme';
import { Icon } from './ui';

const OPEN = 88; // bề ngang phần lộ ra

/** Vuốt sang trái hiện nút Xoá đỏ, vuốt lần nữa hoặc chạm nút thì xoá. Vuốt sang phải thì đóng lại. */
export function SwipeToDelete({ onDelete, children }: { onDelete: () => void; children: ReactNode }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState({ width: 400, height: 60 });
  const fold = useSharedValue<number | null>(null); // đang xoá thì là chiều cao còn lại
  const slide = { duration: useDuration(220) };
  const x = useSharedValue(0);

  const settle = (next: boolean) => {
    'worklet';
    x.set(withTiming(next ? -OPEN : 0, slide));
    runOnJS(setOpen)(next);
  };
  const remove = () => {
    'worklet';
    x.set(
      withTiming(-size.width, slide, () => {
        fold.set(size.height);
        fold.set(withTiming(0, slide, () => runOnJS(onDelete)()));
      }),
    );
  };
  const swipe = usePanGesture({
    // Đang đóng thì chỉ nhận vuốt trái, để vuốt phải vẫn quay lại trang trước.
    activeOffsetX: open ? [-15, 15] : -15,
    failOffsetY: [-12, 12],
    onUpdate: (e) => {
      'worklet';
      x.set(Math.min(0, (open ? -OPEN : 0) + e.translationX));
    },
    onDeactivate: (e) => {
      'worklet';
      const left = e.translationX < -30;
      if (open && left) remove();
      else settle(open ? e.translationX < 30 : left);
    },
  });
  const front = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  const box = useAnimatedStyle(() => (fold.get() === null ? {} : { height: fold.get()! }));

  return (
    // Cả dòng nhận vuốt, vì lần vuốt thứ hai hay bắt đầu ngay trên nút đỏ.
    <GestureDetector gesture={swipe}>
      <Animated.View style={[styles.box, box]} onLayout={(e) => !open && setSize(e.nativeEvent.layout)}>
        {/* Đang đóng thì nút nằm khuất, trình đọc màn hình không cần thấy: xoá được trong trang sửa khoản. */}
        <View style={styles.button} aria-hidden={!open} importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}>
          <Press accessibilityRole="button" disabled={!open} onPress={remove} style={[styles.fill, { backgroundColor: c.danger }]}>
            <Icon name="delete" color={c.onAccent} size={22} />
            <Text style={{ fontSize: 12, fontWeight: '700', color: c.onAccent }}>Xoá</Text>
          </Press>
        </View>
        <Animated.View style={[{ backgroundColor: c.card }, front]}>{children}</Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden' },
  button: { position: 'absolute', right: 0, top: 5, bottom: 5, width: OPEN - 8 },
  fill: { flex: 1, borderRadius: 16, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
});
