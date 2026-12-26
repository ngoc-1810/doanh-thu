// Bản giả lập kèm thư viện không chạy được ở phiên bản này; ở đây chỉ có phần app dùng, không có chuyển động.
import { useRef } from 'react';
import { View } from 'react-native';

export const cubicBezier = () => 'ease';
export const useReducedMotion = () => true;
export function useSharedValue<T>(initial: T) {
  const value = useRef(initial);
  return useRef({ get: () => value.current, set: (next: T) => void (value.current = next) }).current;
}
export const useAnimatedStyle = <T>(style: () => T) => style();
export const withSpring = <T>(value: T) => value;
export const withTiming = <T>(value: T, _config?: object, done?: () => void) => {
  done?.();
  return value;
};
export const runOnJS = <T>(run: T) => run;
export default { View, createAnimatedComponent: <T>(component: T) => component };
