import { useTheme } from 'expo-router';
import { Text, View } from 'react-native';

export function Placeholder({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <Text style={{ color: colors.text, fontSize: 16, textAlign: 'center' }}>{text}</Text>
    </View>
  );
}
