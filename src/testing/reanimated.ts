// Bản giả lập kèm thư viện không chạy được ở phiên bản này; ở đây chỉ có phần app dùng, không có chuyển động.
import { View } from 'react-native';

export const useReducedMotion = () => false;
export default { View, createAnimatedComponent: <T>(component: T) => component };
