import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { INK, usePalette } from './theme';

export type IconName = Extract<SymbolViewProps['name'], { android?: unknown }>['android'];

export function Icon({ name, size, color }: { name: NonNullable<IconName>; size: number; color: string }) {
  return <SymbolView name={{ android: name, web: name }} size={size} tintColor={color} />;
}

/** Big round picture button with its name underneath. */
export function RoundButton(props: {
  icon: NonNullable<IconName>;
  label: string;
  onPress: () => void;
  size?: number;
  background?: string;
  color?: string;
  disabled?: boolean;
  hideLabel?: boolean;
}) {
  const palette = usePalette();
  const { icon, label, onPress, size = 64, disabled = false, hideLabel = false } = props;
  const background = props.background ?? palette.card;
  const color = props.color ?? (props.background ? INK : palette.text);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.wrap, (pressed || disabled) && styles.dim]}>
      <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: background }]}>
        <Icon name={icon} size={size * 0.5} color={color} />
      </View>
      {!hideLabel && <Text style={[styles.label, { color: palette.text }]}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 6, minWidth: 48, flexShrink: 1 },
  circle: { alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  dim: { opacity: 0.45 },
});
