import { TextInput, type TextInputProps } from 'react-native';

import { useColors } from '../theme';
import { formatVnd, parseVnd } from './model';

export function MoneyInput(props: {
  label: string; value: number; onChange: (value: number) => void; style: TextInputProps['style'];
  autoFocus?: boolean;
}) {
  return (
    <TextInput
      style={props.style}
      accessibilityLabel={props.label}
      keyboardType="number-pad"
      placeholder="0"
      placeholderTextColor={useColors().muted}
      autoFocus={props.autoFocus}
      value={props.value === 0 ? '' : formatVnd(props.value).replace(' đ', '')}
      onChangeText={(text) => props.onChange(parseVnd(text))}
    />
  );
}
