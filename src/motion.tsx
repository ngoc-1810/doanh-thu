import { isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { impactAsync, ImpactFeedbackStyle } from 'expo-haptics';
import { useState } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

/** Kính lỏng chỉ có từ iOS 26. Vài bản thử iOS 26 thiếu API và sẽ sập, nên phải hỏi cả hai. */
export const GLASS = isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

/** Thời lượng chuyển động; bằng 0 khi máy bật Giảm chuyển động. */
export const useDuration = (ms: number) => (useReducedMotion() ? 0 : ms);

/** Rung nhẹ báo đã xong; máy không rung được thì thôi. */
export const tap = () => void impactAsync(ImpactFeedbackStyle.Light).catch(() => {});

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
        { transform: [{ scale: pressed ? 0.96 : 1 }], transitionProperty: 'transform', transitionDuration: useDuration(160) },
      ]}
    />
  );
}
