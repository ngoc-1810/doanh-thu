import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useTheme } from 'expo-router';
import { Platform, Text, TextInput } from 'react-native';

import { Press } from '../motion';
import { toDate, toDay, type Day, type Time } from './model';

type Props = { mode: 'date' | 'time'; day: Day; time: Time; onDay: (d: Day) => void; onTime: (t: Time) => void; max?: Date };

const formatDay = (day: Day) => day.split('-').reverse().join('/');

/** Ô chọn ngày hoặc giờ, dùng bộ chọn có sẵn của từng hệ điều hành. */
export function DateField({ mode, day, time, onDay, onTime, max }: Props) {
  const { colors, dark } = useTheme();
  const label = mode === 'date' ? 'Ngày' : 'Giờ';
  const pick = (_: unknown, date: Date) =>
    mode === 'date'
      ? onDay(toDay(date))
      : onTime(`${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`);
  const box = { borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 12, minHeight: 44 };

  if (Platform.OS === 'ios') {
    return (
      <DateTimePicker
        mode={mode}
        display="compact"
        locale="vi-VN"
        themeVariant={dark ? 'dark' : 'light'}
        value={toDate(day, time)}
        maximumDate={max}
        onValueChange={pick}
        accessibilityLabel={label}
      />
    );
  }
  if (Platform.OS === 'android') {
    return (
      <Press
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${mode === 'date' ? formatDay(day) : time}`}
        style={box}
        onPress={() =>
          DateTimePickerAndroid.open({ mode, value: toDate(day, time), is24Hour: true, maximumDate: max, onValueChange: pick })
        }>
        <Text style={{ color: colors.text, fontSize: 16 }}>{mode === 'date' ? formatDay(day) : time}</Text>
      </Press>
    );
  }
  // Thư viện không hỗ trợ web; bản web chỉ để xem thử nên gõ tay.
  return (
    <TextInput
      accessibilityLabel={label}
      style={{ ...box, width: 130, color: colors.text, fontSize: 16 }}
      value={mode === 'date' ? day : time}
      onChangeText={mode === 'date' ? onDay : onTime}
    />
  );
}
