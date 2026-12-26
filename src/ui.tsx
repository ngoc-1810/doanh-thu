import {
  MaterialDesignIcons, type MaterialDesignIconsIconName,
} from '@react-native-vector-icons/material-design-icons';
import { reloadAsync, useUpdates } from 'expo-updates';
import { useEffect, type ReactNode } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, type SwitchProps, Text, useWindowDimensions, View,
  type ColorValue, type ViewStyle,
} from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BOUNCE, GLASS, Press, tap, useAppear, useDuration, usePop } from './motion';
import { useColors } from './theme';

export type IconName = MaterialDesignIconsIconName;

/** Biểu tượng chỉ để trang trí; tên cho trình đọc màn hình nằm ở nút hoặc dòng chứa nó. */
export function Icon(props: { name: IconName; color: ColorValue; size?: number }) {
  return (
    <View accessible={false} aria-hidden importantForAccessibility="no-hide-descendants">
      <MaterialDesignIcons name={props.name} color={props.color} size={props.size ?? 24} />
    </View>
  );
}

// Sáng ở góc trên, tối ở góc dưới, để ô màu có khối.
const SHINE = 'linear-gradient(145deg, rgba(255, 255, 255, 0.3), rgba(255, 255, 255, 0) 55%, rgba(0, 0, 0, 0.12))';

/** Biểu tượng trong ô màu bo góc. */
export function Badge({ icon, color, size = 40 }: { icon: IconName; color: string; size?: number }) {
  return (
    <View
      style={[
        styles.center,
        { width: size, height: size, borderRadius: size * 0.32, borderCurve: 'continuous', backgroundColor: color, backgroundImage: SHINE, boxShadow: `0 3px 8px ${color}40` },
      ]}
    >
      <Icon name={icon} color="#fff" size={size * 0.55} />
    </View>
  );
}

export const CARD_RADIUS = 24;

export function Card({ children }: { children: ReactNode }) {
  const c = useColors();
  return <Animated.View style={[styles.card, { backgroundColor: c.card, boxShadow: c.shadow }, useAppear()]}>{children}</Animated.View>;
}

/** Thẻ nổi bật đầu trang: nền dải màu, chữ bên trong phải là màu trắng. */
export function Hero({ children }: { children: ReactNode }) {
  return (
    <Animated.View style={[styles.hero, useColors().hero, useAppear()]}>
      <Bubble size={180} place={{ right: -50, top: -70 }} drift={[-26, 18]} seconds={9} />
      <Bubble size={120} place={{ right: 70, bottom: -70 }} drift={[34, -22]} seconds={12} />
      <Bubble size={70} place={{ left: -20, bottom: -26 }} drift={[22, -14]} seconds={7} />
      {children}
    </Animated.View>
  );
}

/** Bong bóng trôi chậm qua lại trong thẻ nổi bật. */
function Bubble({ size, place, drift: [x, y], seconds }: { size: number; place: ViewStyle; drift: [number, number]; seconds: number }) {
  const duration = useDuration(seconds * 1000);
  return (
    <Animated.View
      style={[
        styles.bubble, place, { width: size, height: size, borderRadius: size / 2 },
        duration > 0 && {
          animationName: { to: { transform: [{ translateX: x }, { translateY: y }, { scale: 1.12 }] } },
          animationDuration: duration, animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'ease-in-out',
        },
      ]}
    />
  );
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: useColors().line }} />;
}

/** Thanh tiến độ. `ratio` lớn hơn 1 thì vẫn chỉ đầy thanh. */
export function Progress({ ratio, color }: { ratio: number; color: string }) {
  return (
    <View style={[styles.track, { backgroundColor: useColors().field }]}>
      <Animated.View
        style={{
          height: 8, borderRadius: 4, width: `${Math.max(0, Math.min(1, ratio)) * 100}%`, backgroundColor: color,
          animationName: { from: { width: '0%' } }, animationDuration: useDuration(500), animationTimingFunction: 'ease-out',
          transitionProperty: 'width', transitionDuration: useDuration(300),
        }}
      />
    </View>
  );
}

/** Một dòng mở được: biểu tượng, tên, giá trị ngắn, mũi tên. */
export function Row(props: {
  label: string; icon: IconName; color: string; onPress: () => void; value?: string; expanded?: boolean;
}) {
  const c = useColors();
  const arrow = { undefined: 'chevron-right', true: 'chevron-up', false: 'chevron-down' } as const;
  return (
    <Press
      accessibilityRole="button"
      accessibilityState={{ expanded: props.expanded }}
      onPress={props.onPress}
      style={styles.option}
    >
      <Badge icon={props.icon} color={props.color} size={36} />
      <Text numberOfLines={2} style={[styles.flex, { fontSize: 16, color: c.text }]}>{props.label}</Text>
      <Text numberOfLines={1} style={{ fontSize: 14, color: c.muted, flexShrink: 1 }}>{props.value}</Text>
      <Icon name={arrow[`${props.expanded}`]} color={c.muted} />
    </Press>
  );
}

/** Công tắc bật tắt. Trên iPhone `Switch` tự dính lên mép trên của dòng nên phải kéo về giữa. */
export function Toggle(props: SwitchProps) {
  return <Switch trackColor={{ true: useColors().accent }} {...props} style={{ alignSelf: 'center' }} />;
}

/** Ô tròn tích được; dấu tích bật ra khi vừa tích. */
export function Tick({ done }: { done: boolean }) {
  const c = useColors();
  const pop = usePop();
  return (
    <Animated.View
      style={[
        styles.tick, { borderColor: done ? c.accent : c.muted, backgroundColor: done ? c.accent : `${c.accent}00` },
        { transitionProperty: ['backgroundColor', 'borderColor'], transitionDuration: useDuration(200) },
      ]}
    >
      {done && <Animated.View style={pop}><Icon name="check" color={c.onAccent} size={20} /></Animated.View>}
    </Animated.View>
  );
}

/** Ô lớn mở được, xếp hai cột, cho các mục hay dùng. */
export function Tile(props: { label: string; icon: IconName; color: string; onPress: () => void; value?: string }) {
  const c = useColors();
  return (
    <Animated.View style={[styles.tilePlace, useAppear()]}>
      <Press accessibilityRole="button" onPress={props.onPress} style={[styles.tile, { backgroundColor: c.card, boxShadow: c.shadow }]}>
        <Badge icon={props.icon} color={props.color} />
        <View>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 16, fontWeight: '600', color: c.text }}>{props.label}</Text>
          <Text numberOfLines={1} style={{ fontSize: 14, color: c.muted }}>{props.value}</Text>
        </View>
      </Press>
    </Animated.View>
  );
}

export function SectionTitle({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionText, { color: useColors().muted }]}>
        {title}
      </Text>
      {right}
    </View>
  );
}

type ButtonProps = {
  label: string; onPress: () => void; icon?: IconName; disabled?: boolean;
};

export function Button({ soft, ...props }: ButtonProps & { soft?: boolean }) {
  const c = useColors();
  const color = soft ? c.accent : c.onAccent;
  return (
    <Press
      accessibilityRole="button"
      disabled={props.disabled}
      onPress={props.onPress}
      style={[
        styles.button,
        soft ? { backgroundColor: c.tint } : c.fill,
        { opacity: props.disabled ? 0.6 : 1 },
      ]}
    >
      {props.icon && <Icon name={props.icon} color={color} size={22} />}
      <Text style={[styles.buttonText, { color }]}>{props.label}</Text>
    </Press>
  );
}

export function TextButton(props: ButtonProps & { danger?: boolean }) {
  const c = useColors();
  return (
    <Press
      accessibilityRole="button"
      disabled={props.disabled}
      onPress={props.onPress}
      style={styles.textButton}
    >
      <Text style={[styles.link, { color: props.danger ? c.danger : c.accent }]}>{props.label}</Text>
    </Press>
  );
}

export function IconButton(props: ButtonProps & { icon: IconName }) {
  const c = useColors();
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityState={{ disabled: props.disabled }}
      disabled={props.disabled}
      onPress={props.onPress}
      style={[styles.iconButton, props.disabled && { opacity: 0.3 }]}
    >
      <Icon name={props.icon} color={c.accent} size={28} />
    </Press>
  );
}

/** Thanh tab kính nằm đè lên nội dung, nên cuối trang phải chừa thêm chỗ. */
export const TAB_SPACE = GLASS ? 84 : 0;

/** Nút nổi ở góc dưới. Danh sách bên dưới cần chừa FAB_SPACE để không bị che. */
export const FAB_SPACE = 96 + TAB_SPACE;
export function Fab({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Animated.View style={[styles.fabPlace, usePop(260)]}>
      <Press accessibilityRole="button" onPress={onPress} style={[styles.fab, c.fill]}>
        <Icon name="plus" color={c.onAccent} />
        <Text style={[styles.buttonText, { color: c.onAccent }]}>{label}</Text>
      </Press>
    </Animated.View>
  );
}

export function Segmented<T extends string>(props: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const c = useColors();
  return (
    <View accessibilityRole="radiogroup" style={[styles.segmented, { backgroundColor: c.field }]}>
      <View style={styles.thumbTrack}>
        <Animated.View
          style={[
            styles.thumb,
            {
              backgroundColor: c.raised, width: `${100 / props.options.length}%`,
              left: `${(props.options.findIndex((o) => o.value === props.value) * 100) / props.options.length}%`,
              transitionProperty: 'left', transitionDuration: useDuration(320), transitionTimingFunction: BOUNCE,
            },
          ]}
        />
      </View>
      {props.options.map((o) => {
        const checked = o.value === props.value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked }}
            onPress={() => {
              tap();
              props.onChange(o.value);
            }}
            style={styles.segment}
          >
            <Text style={{ fontSize: 14, fontWeight: checked ? '700' : '500', color: c.text }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Một dòng chọn được: biểu tượng, tên, dấu tích khi đang chọn. */
export function OptionRow(props: {
  label: string; icon: IconName; color: string; selected: boolean; onPress: () => void;
}) {
  const c = useColors();
  return (
    <Press
      accessibilityRole="radio"
      accessibilityState={{ checked: props.selected }}
      onPress={props.onPress}
      style={styles.option}
    >
      <Badge icon={props.icon} color={props.color} size={36} />
      <Text style={[styles.flex, { fontSize: 16, color: c.text, fontWeight: props.selected ? '700' : '500' }]}>
        {props.label}
      </Text>
      {props.selected && <Icon name="check" color={c.accent} />}
    </Press>
  );
}

export function ErrorText({ children }: { children: string | null }) {
  const c = useColors();
  if (!children) return null;
  return (
    <Text accessibilityRole="alert" style={{ fontSize: 14, color: c.danger }}>
      {children}
    </Text>
  );
}

/** App tự tải bản mới lúc mở; tải xong mới hiện dòng này. Không bấm thì lần mở sau tự dùng bản mới. */
function UpdateBanner() {
  const c = useColors();
  if (!useUpdates().isUpdatePending) return null;
  return (
    <View accessibilityRole="alert" style={[styles.update, { backgroundColor: c.tint }]}>
      <Text style={[styles.flex, { fontSize: 16, color: c.text }]}>Đã có bản mới</Text>
      <Button label="Cập nhật" onPress={() => reloadAsync()} />
    </View>
  );
}

/** Khung tab: nền, chừa tai thỏ, báo bản mới. */
export function Screen({ children }: { children: ReactNode }) {
  const c = useColors();
  return (
    <SafeAreaView
      edges={['top']}
      style={[
        styles.flex,
        { backgroundColor: c.background, backgroundImage: c.page },
      ]}
    >
      <UpdateBanner />
      {children}
    </SafeAreaView>
  );
}

export function Title({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" style={[styles.title, { color: useColors().text }]}>
      {children}
    </Text>
  );
}

/**
 * Trang con trượt vào từ bên phải. Quay lại bằng nút < hoặc vuốt từ mép trái, trang cũ hiện dần bên dưới.
 * `onSave` thì có nút Lưu bên phải. `footer` nằm cố định ở đáy trang. Đổi `round` thì về đầu trang và mở lại ô nhập đầu tiên.
 */
export function Sheet(props: {
  title: string; onClose: () => void; onSave?: () => void; busy?: boolean; round?: number; footer?: ReactNode; children: ReactNode;
}) {
  const c = useColors();
  const { onClose } = props;
  const { width } = useWindowDimensions();
  const slide = { duration: useDuration(260) };
  const x = useSharedValue(width);
  const leaving = useSharedValue(false);

  useEffect(() => {
    x.set(slide.duration ? withSpring(0, { damping: 30, stiffness: 260, overshootClamping: true }) : 0);
    // Chỉ trượt vào một lần lúc mở.
  }, []);

  const leave = () => {
    'worklet';
    if (leaving.get()) return; // chạm hai lần liền thì chỉ quay lại một trang
    leaving.set(true);
    x.set(withTiming(width, slide, () => runOnJS(onClose)()));
  };
  const swipe = usePanGesture({
    hitSlop: { left: 0, width: 60 },
    activeOffsetX: 15,
    failOffsetY: [-15, 15],
    onUpdate: (e) => {
      'worklet';
      if (!leaving.get()) x.set(Math.max(0, e.translationX));
    },
    onDeactivate: (e) => {
      'worklet';
      // Vuốt nhanh, hoặc kéo quá một phần ba màn hình rồi thả, thì quay lại.
      if (e.velocityX > 500 || (e.translationX > width / 3 && e.velocityX > -100)) leave();
      else if (!leaving.get()) x.set(withTiming(0, slide));
    },
  });
  const page = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }], borderRadius: x.get() > 0 ? 32 : 0 }));
  const shade = useAnimatedStyle(() => ({ opacity: 0.25 * (1 - x.get() / width) }));

  return (
    <Modal transparent animationType="fade" onRequestClose={leave}>
      <GestureHandlerRootView style={styles.flex}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, shade]} />
        <GestureDetector gesture={swipe}>
          <Animated.View style={[styles.flex, styles.page, { backgroundColor: c.background, backgroundImage: c.page }, page]}>
            <SafeAreaView style={styles.flex}>
              <KeyboardAvoidingView
                style={styles.flex}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              >
                <View style={styles.bar}>
                  <View style={styles.barSide}>
                    <IconButton icon="chevron-left" label="Quay lại" onPress={leave} />
                  </View>
                  <Text accessibilityRole="header" style={[styles.barTitle, { color: c.text }]}>
                    {props.title}
                  </Text>
                  <View style={[styles.barSide, { alignItems: 'flex-end' }]}>
                    {props.onSave && <TextButton label="Lưu" onPress={props.onSave} disabled={props.busy} />}
                  </View>
                </View>
                <ScrollView key={props.round} contentContainerStyle={styles.sheetContent} keyboardShouldPersistTaps="handled">
                  {props.children}
                </ScrollView>
                {props.footer && <View style={[styles.footer, { backgroundColor: c.card, boxShadow: c.shadow }]}>{props.footer}</View>}
              </KeyboardAvoidingView>
            </SafeAreaView>
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

/** Hàng ô màu, chọn một. `colors` là mã màu và tên màu. */
export function ColorPicker<T extends string>(props: { colors: Record<T, string>; value: T; onChange: (color: T) => void }) {
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row' }}>
      {(Object.keys(props.colors) as T[]).map((color) => (
        <Press
          key={color}
          accessibilityRole="radio"
          accessibilityLabel={props.colors[color]}
          accessibilityState={{ checked: color === props.value }}
          onPress={() => props.onChange(color)}
          style={styles.color}
        >
          <View style={[styles.colorDot, { backgroundColor: color }]}>
            {color === props.value && <Icon name="check" color="#fff" size={20} />}
          </View>
        </Press>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tick: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  color: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' },
  colorDot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: CARD_RADIUS, borderCurve: 'continuous', paddingHorizontal: 16, paddingVertical: 4 },
  tilePlace: { flexBasis: '47%', flexGrow: 1 },
  tile: { borderRadius: CARD_RADIUS, borderCurve: 'continuous', padding: 14, gap: 10 },
  hero: { borderRadius: 28, borderCurve: 'continuous', paddingHorizontal: 20, paddingVertical: 6, overflow: 'hidden' },
  bubble: { position: 'absolute', backgroundColor: 'rgba(255, 255, 255, 0.1)', backgroundImage: 'linear-gradient(160deg, rgba(255, 255, 255, 0.14), rgba(255, 255, 255, 0))' },
  update: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  section: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44,
    marginTop: 8, paddingHorizontal: 4, gap: 12,
  },
  sectionText: { fontSize: 16, fontWeight: '600' },
  title: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5, marginTop: 8, marginBottom: 12 },
  button: {
    flexDirection: 'row', gap: 8, minHeight: 48, borderRadius: 24, paddingHorizontal: 20,
    alignItems: 'center', justifyContent: 'center',
  },
  buttonText: { fontSize: 16, fontWeight: '700' },
  textButton: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  link: { fontSize: 16, fontWeight: '600' },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  fabPlace: { position: 'absolute', right: 16, bottom: 16 + TAB_SPACE },
  fab: {
    height: 56, borderRadius: 28, paddingHorizontal: 22,
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  segmented: { flexDirection: 'row', padding: 3, borderRadius: 25 },
  thumbTrack: { position: 'absolute', top: 3, bottom: 3, left: 3, right: 3 },
  thumb: { position: 'absolute', top: 0, bottom: 0, borderRadius: 22, boxShadow: '0 2px 6px rgba(16, 32, 56, 0.12)' },
  segment: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingVertical: 8 },
  page: { boxShadow: '-4px 0 16px rgba(16, 32, 56, 0.18)' },
  bar: { flexDirection: 'row', alignItems: 'center', paddingLeft: 4, paddingRight: 16 },
  barSide: { width: 66 },
  barTitle: { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '700' },
  footer: { paddingHorizontal: 16, paddingVertical: 6, borderTopLeftRadius: CARD_RADIUS, borderTopRightRadius: CARD_RADIUS, borderCurve: 'continuous' },
  sheetContent: { padding: 16, paddingBottom: 40, gap: 12 },
});
