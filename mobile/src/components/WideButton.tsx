import { Pressable, StyleSheet, Text } from 'react-native';

import { Icon, type IconName } from './RoundButton';
import { AMBER, INK } from './theme';

export function WideButton(props: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: NonNullable<IconName>;
  background?: string;
  color?: string;
}) {
  const { label, onPress, disabled = false, icon, background = AMBER, color = INK } = props;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.wide, { backgroundColor: background }, (pressed || disabled) && styles.dim]}>
      {icon && <Icon name={icon} size={28} color={color} />}
      <Text style={[styles.text, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wide: {
    alignSelf: 'stretch',
    minHeight: 68,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  text: { flexShrink: 1, fontSize: 21, lineHeight: 30, fontWeight: '700', textAlign: 'center' },
  dim: { opacity: 0.45 },
});
