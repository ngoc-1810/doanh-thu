import { isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { impactAsync, ImpactFeedbackStyle } from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';

/** Kính lỏng chỉ có từ iOS 26. Vài bản thử iOS 26 thiếu API và sẽ sập, nên phải hỏi cả hai. */
export const GLASS = isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

/** Thời lượng chuyển động; bằng 0 khi máy bật Giảm chuyển động. */
export const useDuration = (ms: number) => (useReducedMotion() ? 0 : ms);

/** Rung nhẹ báo đã xong; máy không rung được thì thôi. */
export const tap = () => void impactAsync(ImpactFeedbackStyle.Light).catch(() => {});

/** Nhún nhẹ quá đích rồi về, cho nút và thanh trượt. */
export const BOUNCE = cubicBezier(0.34, 1.5, 0.64, 1);

// Các thẻ cùng hiện một lúc thì nối đuôi nhau, thẻ dưới trễ hơn thẻ trên một chút.
let lastShown = 0;
let turn = 0;
const nextDelay = () => {
  const now = Date.now();
  turn = now - lastShown < 80 ? turn + 1 : 0;
  lastShown = now;
  return Math.min(turn, 7) * 55;
};

/** Trồi lên rồi dừng êm, cho thẻ vừa hiện. */
export function useAppear() {
  const [delay] = useState(nextDelay);
  const duration = useDuration(520);
  return {
    animationName: { from: { opacity: 0, transform: [{ translateY: 26 }, { scale: 0.96 }] } },
    animationDuration: duration,
    animationDelay: duration && delay,
    animationFillMode: 'backwards' as const,
    animationTimingFunction: cubicBezier(0.16, 1, 0.3, 1),
  };
}

/** Bật ra rồi nhún, cho dấu tích và nút nổi. Không đổi độ mờ, vì kính lỏng nằm trong lớp mờ thì không hiện. */
export const usePop = (delay = 0) => ({
  animationName: { from: { transform: [{ scale: 0 }] } },
  animationDuration: useDuration(380),
  animationDelay: useDuration(delay),
  animationFillMode: 'backwards' as const,
  animationTimingFunction: BOUNCE,
});

/** Số chạy dần từ giá trị cũ tới `value`, như số dư trong app ngân hàng. Đặt trong thẻ Text, chỉ mình nó vẽ lại. */
export function Rolling({ value, format }: { value: number; format: (value: number) => string }) {
  const duration = useDuration(750);
  const [shown, setShown] = useState(duration ? 0 : value);
  const current = useRef(shown);
  useEffect(() => {
    const from = current.current;
    // Mốc giờ của khung hình, không dùng đồng hồ máy vì đồng hồ có thể bị chỉnh.
    let start: number | undefined;
    let frame = 0;
    const step = (time: number) => {
      start ??= time;
      const part = duration ? Math.min(1, (time - start) / duration) : 1;
      current.current = Math.round(from + (value - from) * (1 - (1 - part) ** 4));
      setShown(current.current);
      if (part < 1) frame = requestAnimationFrame(step);
    };
    if (duration) frame = requestAnimationFrame(step);
    else step(0);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);
  return format(shown);
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Pressable thu nhỏ nhẹ khi chạm. */
export function Press({ style, ...props }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
  const [pressed, setPressed] = useState(false);
  return (
    <AnimatedPressable
      {...props}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={[
        style,
        { transform: [{ scale: pressed ? 0.96 : 1 }], transitionProperty: 'transform', transitionDuration: useDuration(240), transitionTimingFunction: BOUNCE },
      ]}
    />
  );
}
