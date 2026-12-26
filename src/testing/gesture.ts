// Bản giả lập: bài kiểm không vuốt được, chỉ cần dựng được trang.
import type { ReactNode } from 'react';
import { View } from 'react-native';

export const GestureHandlerRootView = View;
export const GestureDetector = (props: { children: ReactNode }) => props.children;
export const usePanGesture = () => ({});
