import {
  MaterialDesignIcons, type MaterialDesignIconsIconName,
} from '@react-native-vector-icons/material-design-icons';
import { reloadAsync, useUpdates } from 'expo-updates';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View,
  type ColorValue,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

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

/** Biểu tượng trong vòng tròn màu. */
export function Badge({ icon, color, size = 40 }: { icon: IconName; color: string; size?: number }) {
  const { dark } = useColors();
  return (
    <View
      style={[
        styles.center,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: dark ? color : `${color}22` },
      ]}
    >
      <Icon name={icon} color={dark ? '#fff' : color} size={size * 0.55} />
    </View>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={[styles.card, { backgroundColor: useColors().card }]}>{children}</View>;
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: useColors().line }} />;
}

/** Thanh tiến độ. `ratio` lớn hơn 1 thì vẫn chỉ đầy thanh. */
export function Progress({ ratio, color }: { ratio: number; color: string }) {
  return (
    <View style={[styles.track, { backgroundColor: useColors().field }]}>
      <View style={{ height: 8, width: `${Math.max(0, Math.min(1, ratio)) * 100}%`, backgroundColor: color }} />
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
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: props.expanded }}
      onPress={props.onPress}
      style={styles.option}
    >
      <Badge icon={props.icon} color={props.color} size={36} />
      <Text style={[styles.flex, { fontSize: 16, color: c.text }]}>{props.label}</Text>
      <Text numberOfLines={1} style={{ fontSize: 15, color: c.muted, flexShrink: 1 }}>{props.value}</Text>
      <Icon name={arrow[`${props.expanded}`]} color={c.muted} />
    </Pressable>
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
    <Pressable
      accessibilityRole="button"
      disabled={props.disabled}
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: soft ? c.tint : c.accent, opacity: pressed || props.disabled ? 0.6 : 1 },
      ]}
    >
      {props.icon && <Icon name={props.icon} color={color} size={22} />}
      <Text style={[styles.buttonText, { color }]}>{props.label}</Text>
    </Pressable>
  );
}

export function TextButton(props: ButtonProps & { danger?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={props.disabled}
      onPress={props.onPress}
      style={styles.textButton}
    >
      <Text style={[styles.link, { color: props.danger ? c.danger : c.accent }]}>{props.label}</Text>
    </Pressable>
  );
}

export function IconButton(props: ButtonProps & { icon: IconName }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityState={{ disabled: props.disabled }}
      disabled={props.disabled}
      onPress={props.onPress}
      style={[styles.iconButton, props.disabled && { opacity: 0.3 }]}
    >
      <Icon name={props.icon} color={c.accent} size={28} />
    </Pressable>
  );
}

/** Nút nổi ở góc dưới. Danh sách bên dưới cần chừa FAB_SPACE để không bị che. */
export const FAB_SPACE = 96;
export function Fab({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.fab, { backgroundColor: c.accent }]}
    >
      <Icon name="plus" color={c.onAccent} />
      <Text style={[styles.buttonText, { color: c.onAccent }]}>{label}</Text>
    </Pressable>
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
      {props.options.map((o) => {
        const checked = o.value === props.value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked }}
            onPress={() => props.onChange(o.value)}
            style={[styles.segment, checked && { backgroundColor: c.card }]}
          >
            <Text style={{ fontSize: 15, fontWeight: checked ? '700' : '500', color: c.text }}>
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
    <Pressable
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
    </Pressable>
  );
}

export function ErrorText({ children }: { children: string | null }) {
  const c = useColors();
  if (!children) return null;
  return (
    <Text accessibilityRole="alert" style={{ fontSize: 15, color: c.danger }}>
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
  return (
    <SafeAreaView edges={['top']} style={[styles.flex, { backgroundColor: useColors().background }]}>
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

/** Màn hình trượt lên, có nút đóng bên trái và (nếu cần) nút Lưu bên phải. Đổi `round` thì về đầu trang và mở lại ô nhập đầu tiên. */
export function Sheet(props: {
  title: string; closeLabel: string; onClose: () => void; onSave?: () => void; busy?: boolean; round?: number;
  children: ReactNode;
}) {
  const c = useColors();
  return (
    <Modal animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaView style={[styles.flex, { backgroundColor: c.background }]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.bar}>
            <View style={styles.barSide}>
              <TextButton label={props.closeLabel} onPress={props.onClose} />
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
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 16, paddingHorizontal: 16, paddingVertical: 4 },
  update: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  section: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44,
    marginTop: 8, paddingHorizontal: 4, gap: 12,
  },
  sectionText: { fontSize: 16, fontWeight: '600' },
  title: { fontSize: 28, fontWeight: '700', marginTop: 8, marginBottom: 12 },
  button: {
    flexDirection: 'row', gap: 8, minHeight: 48, borderRadius: 24, paddingHorizontal: 20,
    alignItems: 'center', justifyContent: 'center',
  },
  buttonText: { fontSize: 16, fontWeight: '700' },
  textButton: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  link: { fontSize: 16, fontWeight: '600' },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  fab: {
    position: 'absolute', right: 16, bottom: 16, height: 56, borderRadius: 28, paddingHorizontal: 22,
    flexDirection: 'row', alignItems: 'center', gap: 8,
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.2)',
  },
  segmented: { flexDirection: 'row', padding: 3, borderRadius: 25 },
  segment: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54 },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  barSide: { width: 72 },
  barTitle: { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '700' },
  sheetContent: { padding: 16, paddingBottom: 40, gap: 12 },
});
